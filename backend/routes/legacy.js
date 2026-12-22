import bcrypt from "bcryptjs";
import User from "../models/user.js";
import Tweet from "../models/tweet.js";
import { Subscription } from "../models/billing.js";
import { NotificationPreference } from "../models/features.js";
import { generateAlphabetPassword } from "../lib/utils.js";

export function authRouterLegacy(app) {
  app.post("/register", async (req, res) => {
    try {
      const { email, username, displayName, avatar, password } = req.body || {};
      if (!email || !username || !displayName) return res.status(400).json({ error: "email, username and displayName are required" });
      const existing = await User.findOne({ email: String(email).toLowerCase() });
      if (existing) return res.status(200).json(existing.toObject());
      const rawPassword = password || generateAlphabetPassword(16);
      const user = await User.create({
        email: String(email).toLowerCase(),
        username: String(username).toLowerCase(),
        displayName,
        avatar: avatar || `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(displayName)}`,
        passwordHash: await bcrypt.hash(rawPassword, 12),
      });
      await Subscription.create({ user: user._id, planKey: "free" });
      await NotificationPreference.create({ user: user._id });
      const out = user.toObject();
      if (!password) out.devGeneratedPassword = rawPassword;
      res.status(201).json(out);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.get("/loggedinuser", async (req, res) => {
    const { email } = req.query;
    if (!email) return res.status(400).json({ error: "Email required" });
    const user = await User.findOne({ email: String(email).toLowerCase() });
    if (!user) return res.status(404).json({ error: "User not found" });
    const out = user.toObject();
    delete out.passwordHash;
    res.json(out);
  });

  app.patch("/userupdate/:email", async (req, res) => {
    const allowed = ["displayName", "bio", "location", "website", "avatar", "coverImage"];
    const set = {};
    for (const k of allowed) if (req.body[k] !== undefined) set[k] = req.body[k];
    const updated = await User.findOneAndUpdate({ email: String(req.params.email).toLowerCase() }, { $set: set }, { new: true });
    if (!updated) return res.status(404).json({ error: "User not found" });
    const out = updated.toObject();
    delete out.passwordHash;
    res.json(out);
  });

  app.post("/post", async (req, res) => {
    try {
      const { author, content, image } = req.body || {};
      const user = typeof author === "string" && author.length === 24 ? await User.findById(author) : await User.findOne({ email: author });
      if (!user || !content) return res.status(400).json({ error: "Valid author and content required" });
      const tweet = await Tweet.create({ author: user._id, content, image: image || null, hashtags: (content.match(/#(\w+)/g) || []).map((h) => h.slice(1).toLowerCase()) });
      await tweet.populate("author", "-passwordHash");
      res.status(201).json(tweet);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.get("/post", async (req, res) => {
    const tweets = await Tweet.find().sort({ timestamp: -1 }).populate("author", "-passwordHash");
    res.json(tweets);
  });

  app.post("/like/:tweetid", async (req, res) => {
    const tweet = await Tweet.findById(req.params.tweetid);
    if (!tweet) return res.status(404).json({ error: "Tweet not found" });
    const uid = String(req.body.userId || "");
    if (uid && !tweet.likedBy.some((x) => String(x) === uid)) {
      tweet.likesCount += 1;
      tweet.likedBy.push(uid);
      await tweet.save();
    }
    res.json(tweet);
  });

  app.post("/retweet/:tweetid", async (req, res) => {
    const tweet = await Tweet.findById(req.params.tweetid);
    if (!tweet) return res.status(404).json({ error: "Tweet not found" });
    const uid = String(req.body.userId || "");
    if (uid && !tweet.retweetedBy.some((x) => String(x) === uid)) {
      tweet.repostsCount += 1;
      tweet.retweetedBy.push(uid);
      await tweet.save();
    }
    res.json(tweet);
  });
}
