import express from "express";
import User from "../models/user.js";
import { Follow } from "../models/social.js";
import { Notification } from "../models/features.js";
import Tweet from "../models/tweet.js";
import { authRequired, optionalAuth } from "../lib/auth.js";
import { now } from "../lib/clock.js";

const router = express.Router();

router.get("/suggestions", optionalAuth, async (req, res) => {
  const excluded = req.user ? [req.user._id, ...(await Follow.find({ follower: req.user._id }).select("following")).map((f) => f.following)] : [];
  const items = await User.find({ _id: { $nin: excluded } }).select("username displayName avatar bio verified").limit(8);
  res.json({ items });
});

router.get("/search", async (req, res) => {
  const q = String(req.query.q || "").trim();
  if (!q) return res.json({ users: [] });
  const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
  const users = await User.find({ $or: [{ displayName: regex }, { username: regex }] })
    .select("username displayName avatar bio verified")
    .limit(20);
  res.json({ users });
});

router.get("/news", (req, res) => {
  res.json({
    disclaimer: "Sample demonstration content — not verified current news.",
    items: [
      { id: "sample-1", headline: "Demo: Local cricket league concludes thrilling final", category: "Cricket (Sample)", timestamp: "2026-12-22T06:00:00Z", thumbnail: "", relatedPosts: 42 },
      { id: "sample-2", headline: "Demo: Researchers discuss new telescope observations", category: "Science (Sample)", timestamp: "2026-12-22T04:30:00Z", thumbnail: "", relatedPosts: 18 },
      { id: "sample-3", headline: "Demo: Community science fair schedules weekend sessions", category: "Science (Sample)", timestamp: "2026-12-21T16:15:00Z", thumbnail: "", relatedPosts: 9 },
    ],
  });
});

router.get("/:username", optionalAuth, async (req, res) => {
  const user = await User.findOne({ username: String(req.params.username).toLowerCase() }).select("-passwordHash");
  if (!user) return res.status(404).json({ error: "User not found" });
  const [followersCount, followingCount, following, tweets] = await Promise.all([
    Follow.countDocuments({ following: user._id }),
    Follow.countDocuments({ follower: user._id }),
    req.user ? Follow.findOne({ follower: req.user._id, following: user._id }) : null,
    Tweet.find({ author: user._id, replyTo: null }).sort({ timestamp: -1 }).limit(50).populate("author", "-passwordHash"),
  ]);
  res.json({
    user,
    followersCount,
    followingCount,
    following: Boolean(following),
    tweets,
  });
});

router.post("/:id/follow", authRequired, async (req, res) => {
  const target = await User.findById(req.params.id);
  if (!target) return res.status(404).json({ error: "User not found" });
  if (String(target._id) === String(req.user._id)) return res.status(400).json({ error: "You cannot follow yourself" });
  const existing = await Follow.findOne({ follower: req.user._id, following: target._id });
  if (existing) {
    await existing.deleteOne();
    res.json({ following: false });
  } else {
    await Follow.create({ follower: req.user._id, following: target._id });
    await Notification.create({
      recipient: target._id,
      actor: req.user._id,
      type: "follow",
      title: `${req.user.displayName} followed you`,
      body: `@${req.user.username}`,
      link: `/profile/${req.user.username}`,
    });
    res.json({ following: true });
  }
});

router.get("/:username/followers", async (req, res) => {
  const user = await User.findOne({ username: String(req.params.username).toLowerCase() });
  if (!user) return res.status(404).json({ error: "User not found" });
  const follows = await Follow.find({ following: user._id }).populate("follower", "-passwordHash");
  res.json({ items: follows.map((f) => f.follower) });
});

router.get("/:username/following", async (req, res) => {
  const user = await User.findOne({ username: String(req.params.username).toLowerCase() });
  if (!user) return res.status(404).json({ error: "User not found" });
  const follows = await Follow.find({ follower: user._id }).populate("following", "-passwordHash");
  res.json({ items: follows.map((f) => f.following) });
});

router.patch("/me/phone", authRequired, async (req, res) => {
  const phone = String(req.body.phone || "").trim();
  if (!/^\+?[0-9]{10,15}$/.test(phone)) return res.status(400).json({ error: "Enter a valid phone number with country code" });
  const user = await User.findByIdAndUpdate(req.user._id, { $set: { phone } }, { new: true }).select("-passwordHash");
  res.json({ user });
});

export default router;
