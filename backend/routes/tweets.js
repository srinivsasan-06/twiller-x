import express from "express";
import Tweet from "../models/tweet.js";
import User from "../models/user.js";
import { Like, Repost, Bookmark } from "../models/engagement.js";
import { Follow } from "../models/social.js";
import { Subscription, SubscriptionPlan } from "../models/billing.js";
import { TweetUsageLimit } from "../models/features.js";
import { authRequired, optionalAuth } from "../lib/auth.js";
import { istDateKey, windows } from "../lib/time.js";
import { now } from "../lib/clock.js";
import { evaluateNewTweet } from "../lib/notificationEngine.js";

const router = express.Router();

export function extractTagsAndMentions(text = "") {
  const hashtags = [...new Set((text.match(/#([\w\u0900-\u097F]+)/g) || []).map((t) => t.slice(1).toLowerCase()))];
  const mentions = [...new Set((text.match(/@([a-zA-Z0-9_]+)/g) || []).map((t) => t.slice(1).toLowerCase()))];
  return { hashtags, mentions };
}

export async function resolveActivePlan(userId) {
  let sub = await Subscription.findOne({ user: userId });
  if (!sub) sub = await Subscription.create({ user: userId, planKey: "free" });
  let key = sub.planKey;
  if (sub.status === "expired" || (sub.expiresAt && sub.expiresAt <= now())) {
    key = "free";
    sub.planKey = "free";
    sub.status = "active";
    sub.expiresAt = null;
    await sub.save();
  }
  const plan = await SubscriptionPlan.findOne({ key });
  return { sub, plan };
}

export async function getUsage(userId) {
  const { sub, plan } = await resolveActivePlan(userId);
  const istDate = istDateKey();
  const usage = await TweetUsageLimit.findOne({ user: userId, istDate });
  const used = usage?.count || 0;
  const unlimited = plan.tweetLimit >= 1000000;
  return {
    planKey: sub.planKey,
    planName: plan.name,
    limit: plan.tweetLimit,
    unlimited,
    used,
    remaining: unlimited ? null : Math.max(0, plan.tweetLimit - used),
    resetsAtIST: "12:00 AM IST",
    istDate,
  };
}

export async function consumeAllowance(userId) {
  const { sub, plan } = await resolveActivePlan(userId);
  const limit = plan.tweetLimit;
  if (limit >= 1000000) return { ok: true, usage: await getUsage(userId) };
  const istDate = istDateKey();
  await TweetUsageLimit.findOneAndUpdate(
    { user: userId, istDate },
    { $setOnInsert: { user: userId, istDate, count: 0, limit, planKey: sub.planKey } },
    { upsert: true, new: true }
  );
  const claimed = await TweetUsageLimit.findOneAndUpdate(
    { user: userId, istDate, count: { $lt: limit } },
    { $inc: { count: 1 }, $set: { limit, planKey: sub.planKey } },
    { new: true }
  );
  if (!claimed) {
    return {
      ok: false,
      usage: await getUsage(userId),
      error: `Daily posting limit reached for the ${plan.name} plan (${limit} tweet${limit === 1 ? "" : "s"}/day). Upgrade your subscription or wait until midnight IST.`,
    };
  }
  return { ok: true, usage: { ...(await getUsage(userId)), used: claimed.count, remaining: Math.max(0, limit - claimed.count) } };
}

function serializeTweet(tweet, currentUserId) {
  const obj = tweet.toObject ? tweet.toObject() : { ...tweet };
  if (currentUserId) {
    obj.liked = (obj.likedBy || []).some((id) => String(id) === String(currentUserId));
    obj.retweeted = (obj.retweetedBy || []).some((id) => String(id) === String(currentUserId));
  }
  return obj;
}

router.get("/", optionalAuth, async (req, res) => {
  try {
    const { tab, q, hashtag, author, limit = 30, cursor } = req.query;
    const filter = { replyTo: null };
    if (tab === "following" && req.user) {
      const follows = await Follow.find({ follower: req.user._id }).select("following");
      filter.author = { $in: [...follows.map((f) => f.following), req.user._id] };
    }
    if (q) filter.$text = { $search: String(q) };
    if (hashtag) filter.hashtags = String(hashtag).toLowerCase().replace(/^#/, "");
    if (author) {
      const u = await User.findOne({ username: String(author).toLowerCase() });
      if (!u) return res.json({ items: [], nextCursor: null });
      filter.author = u._id;
    }
    if (cursor) {
      const c = new Date(cursor);
      if (!isNaN(c.getTime())) filter.timestamp = { $lt: c };
    }
    const items = await Tweet.find(filter)
      .sort({ timestamp: -1 })
      .limit(Math.min(Number(limit) || 30, 100))
      .populate("author", "-passwordHash")
      .populate("replyTo")
      .populate("quoteOf");
    res.json({ items: items.map((t) => serializeTweet(t, req.user?._id)), nextCursor: items.length ? items[items.length - 1].timestamp : null });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/trending", async (req, res) => {
  const since = new Date(now().getTime() - 7 * 24 * 3600 * 1000);
  const agg = await Tweet.aggregate([
    { $match: { timestamp: { $gte: since }, hashtags: { $exists: true, $ne: [] } } },
    { $unwind: "$hashtags" },
    { $group: { _id: "$hashtags", posts: { $sum: 1 } } },
    { $sort: { posts: -1 } },
    { $limit: 10 },
  ]);
  res.json({ items: agg.map((a) => ({ hashtag: a._id, posts: a.posts, category: "Trending" })) });
});

router.get("/bookmarks", authRequired, async (req, res) => {
  const bookmarks = await Bookmark.find({ user: req.user._id }).sort({ createdAt: -1 });
  const items = await Tweet.find({ _id: { $in: bookmarks.map((b) => b.tweet) } })
    .sort({ timestamp: -1 })
    .populate("author", "-passwordHash");
  res.json({ items: items.map((t) => serializeTweet(t, req.user._id)) });
});

router.get("/:id", optionalAuth, async (req, res) => {
  const tweet = await Tweet.findById(req.params.id).populate("author", "-passwordHash").populate("quoteOf");
  if (!tweet) return res.status(404).json({ error: "Tweet not found" });
  const replies = await Tweet.find({ replyTo: tweet._id }).sort({ timestamp: -1 }).populate("author", "-passwordHash");
  res.json({ tweet: serializeTweet(tweet, req.user?._id), replies: replies.map((r) => serializeTweet(r, req.user?._id)) });
});

router.post("/", authRequired, async (req, res) => {
  try {
    const { content = "", media = [], image, video, audio, audioDuration, audioCaption, poll, replyTo, quoteOf, visibility } = req.body || {};
    if (audio && !windows.audio().allowed) {
      return res.status(403).json({ error: "Audio tweets can be posted only between 2:00 PM and 7:00 PM IST.", timeWindow: windows.audio() });
    }
    const hasMedia = (Array.isArray(media) && media.length > 0) || image || video || audio;
    if (!String(content).trim() && !hasMedia && !poll) {
      return res.status(400).json({ error: "Tweet cannot be empty" });
    }
    if (String(content).length > 280) return res.status(400).json({ error: "Tweet exceeds 280 characters" });

    const allowance = await consumeAllowance(req.user._id);
    if (!allowance.ok) return res.status(403).json({ error: allowance.error, usage: allowance.usage });

    const { hashtags, mentions } = extractTagsAndMentions(content);
    const tweet = await Tweet.create({
      author: req.user._id,
      content: String(content).trim(),
      hashtags,
      mentions,
      media: Array.isArray(media) ? media : [],
      image: image || null,
      video: video || null,
      audio: audio || null,
      audioDuration: audioDuration || null,
      audioCaption: audioCaption || "",
      poll,
      replyTo: replyTo || null,
      quoteOf: quoteOf || null,
      visibility: visibility || "public",
      timestamp: now(),
    });
    if (replyTo) await Tweet.updateOne({ _id: replyTo }, { $inc: { repliesCount: 1 } });
    if (quoteOf) await Tweet.updateOne({ _id: quoteOf }, { $inc: { quotesCount: 1 } });
    await tweet.populate("author", "-passwordHash");
    const io = req.app.get("io");
    if (io && !replyTo) io.emit("tweet:new", serializeTweet(tweet, req.user._id));
    const notificationResult = await evaluateNewTweet(tweet, io);
    res.status(201).json({ tweet: serializeTweet(tweet, req.user._id), usage: allowance.usage, keywordNotifications: notificationResult });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.patch("/:id", authRequired, async (req, res) => {
  const tweet = await Tweet.findById(req.params.id);
  if (!tweet) return res.status(404).json({ error: "Tweet not found" });
  if (String(tweet.author) !== String(req.user._id)) return res.status(403).json({ error: "Not authorized" });
  if (req.body.content !== undefined) {
    if (String(req.body.content).length > 280) return res.status(400).json({ error: "Tweet exceeds 280 characters" });
    tweet.content = String(req.body.content).trim();
    const { hashtags, mentions } = extractTagsAndMentions(tweet.content);
    tweet.hashtags = hashtags;
    tweet.mentions = mentions;
  }
  if (req.body.audioCaption !== undefined) tweet.audioCaption = req.body.audioCaption;
  await tweet.save();
  await tweet.populate("author", "-passwordHash");
  res.json({ tweet: serializeTweet(tweet, req.user._id) });
});

router.delete("/:id", authRequired, async (req, res) => {
  const tweet = await Tweet.findById(req.params.id);
  if (!tweet) return res.status(404).json({ error: "Tweet not found" });
  if (String(tweet.author) !== String(req.user._id)) return res.status(403).json({ error: "Not authorized" });
  await Promise.all([
    Like.deleteMany({ tweet: tweet._id }),
    Repost.deleteMany({ tweet: tweet._id }),
    Bookmark.deleteMany({ tweet: tweet._id }),
    Tweet.deleteMany({ replyTo: tweet._id }),
  ]);
  await tweet.deleteOne();
  res.json({ ok: true });
});

router.post("/:id/like", authRequired, async (req, res) => {
  const tweet = await Tweet.findById(req.params.id);
  if (!tweet) return res.status(404).json({ error: "Tweet not found" });
  const exists = await Like.findOne({ user: req.user._id, tweet: tweet._id });
  if (exists) {
    await exists.deleteOne();
    await Tweet.updateOne({ _id: tweet._id }, { $inc: { likesCount: -1 }, $pull: { likedBy: req.user._id } });
  } else {
    await Like.create({ user: req.user._id, tweet: tweet._id });
    await Tweet.updateOne({ _id: tweet._id }, { $inc: { likesCount: 1 }, $addToSet: { likedBy: req.user._id } });
  }
  const updated = await Tweet.findById(tweet._id).populate("author", "-passwordHash");
  res.json({ tweet: serializeTweet(updated, req.user._id) });
});

router.post("/:id/reply", authRequired, async (req, res) => {
  const { content } = req.body || {};
  if (!content?.trim()) return res.status(400).json({ error: "Reply cannot be empty" });
  const parent = await Tweet.findById(req.params.id);
  if (!parent) return res.status(404).json({ error: "Tweet not found" });
  const allowance = await consumeAllowance(req.user._id);
  if (!allowance.ok) return res.status(403).json({ error: allowance.error, usage: allowance.usage });
  const { hashtags, mentions } = extractTagsAndMentions(content);
  const reply = await Tweet.create({
    author: req.user._id,
    content: String(content).trim(),
    hashtags,
    mentions,
    replyTo: parent._id,
    timestamp: now(),
  });
  await Tweet.updateOne({ _id: parent._id }, { $inc: { repliesCount: 1 } });
  await reply.populate("author", "-passwordHash");
  res.status(201).json({ tweet: serializeTweet(reply, req.user._id), usage: allowance.usage });
});

router.post("/:id/repost", authRequired, async (req, res) => {
  const tweet = await Tweet.findById(req.params.id);
  if (!tweet) return res.status(404).json({ error: "Tweet not found" });
  const exists = await Repost.findOne({ user: req.user._id, tweet: tweet._id, isQuote: false });
  if (exists) {
    await exists.deleteOne();
    await Tweet.updateOne({ _id: tweet._id }, { $inc: { repostsCount: -1 }, $pull: { retweetedBy: req.user._id } });
  } else {
    await Repost.create({ user: req.user._id, tweet: tweet._id, isQuote: false });
    await Tweet.updateOne({ _id: tweet._id }, { $inc: { repostsCount: 1 }, $addToSet: { retweetedBy: req.user._id } });
  }
  const updated = await Tweet.findById(tweet._id).populate("author", "-passwordHash");
  res.json({ tweet: serializeTweet(updated, req.user._id) });
});

router.post("/:id/quote", authRequired, async (req, res) => {
  const { content = "" } = req.body || {};
  const parent = await Tweet.findById(req.params.id);
  if (!parent) return res.status(404).json({ error: "Tweet not found" });
  const allowance = await consumeAllowance(req.user._id);
  if (!allowance.ok) return res.status(403).json({ error: allowance.error, usage: allowance.usage });
  const tweet = await Tweet.create({
    author: req.user._id,
    content: String(content).trim(),
    quoteOf: parent._id,
    hashtags: extractTagsAndMentions(content).hashtags,
    mentions: extractTagsAndMentions(content).mentions,
    timestamp: now(),
  });
  await Tweet.updateOne({ _id: parent._id }, { $inc: { quotesCount: 1 } });
  await Repost.create({ user: req.user._id, tweet: tweet._id, isQuote: true });
  await tweet.populate("author", "-passwordHash");
  res.status(201).json({ tweet: serializeTweet(tweet, req.user._id), usage: allowance.usage });
});

router.post("/:id/bookmark", authRequired, async (req, res) => {
  const tweet = await Tweet.findById(req.params.id);
  if (!tweet) return res.status(404).json({ error: "Tweet not found" });
  const exists = await Bookmark.findOne({ user: req.user._id, tweet: tweet._id });
  if (exists) {
    await exists.deleteOne();
    await Tweet.updateOne({ _id: tweet._id }, { $inc: { bookmarksCount: -1 } });
  } else {
    await Bookmark.create({ user: req.user._id, tweet: tweet._id });
    await Tweet.updateOne({ _id: tweet._id }, { $inc: { bookmarksCount: 1 } });
  }
  res.json({ bookmarked: !exists });
});

router.post("/:id/view", async (req, res) => {
  await Tweet.updateOne({ _id: req.params.id }, { $inc: { viewsCount: 1 } });
  res.json({ ok: true });
});

router.get("/usage/me", authRequired, async (req, res) => {
  res.json(await getUsage(req.user._id));
});

export default router;
