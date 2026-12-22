import express from "express";
import { Notification, NotificationPreference } from "../models/features.js";
import { authRequired } from "../lib/auth.js";
import { getAvailability } from "../lib/time.js";

const router = express.Router();

async function getOrCreatePrefs(userId) {
  let pref = await NotificationPreference.findOne({ user: userId });
  if (!pref) pref = await NotificationPreference.create({ user: userId });
  return pref;
}

router.get("/", authRequired, async (req, res) => {
  const items = await Notification.find({ recipient: req.user._id }).sort({ createdAt: -1 }).limit(100).populate("actor", "-passwordHash");
  const unreadCount = await Notification.countDocuments({ recipient: req.user._id, read: false });
  res.json({ items, unreadCount });
});

router.post("/read", authRequired, async (req, res) => {
  const filter = { recipient: req.user._id };
  if (req.body.id) filter._id = req.body.id;
  await Notification.updateMany(filter, { $set: { read: true } });
  res.json({ ok: true });
});

router.get("/preferences", authRequired, async (req, res) => {
  res.json({ preferences: await getOrCreatePrefs(req.user._id) });
});

router.patch("/preferences", authRequired, async (req, res) => {
  const pref = await getOrCreatePrefs(req.user._id);
  const allowed = ["browserNotifications", "cricketNotifications", "scienceNotifications", "permissionStatus"];
  for (const k of allowed) {
    if (req.body[k] !== undefined) pref[k] = req.body[k];
  }
  await pref.save();
  res.json({ preferences: pref });
});

router.get("/availability", authRequired, async (req, res) => {
  res.json(getAvailability());
});

export default router;
