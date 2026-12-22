import express from "express";
import { Message } from "../models/social.js";
import User from "../models/user.js";
import { authRequired } from "../lib/auth.js";

const router = express.Router();

function conversationId(a, b) {
  return [String(a), String(b)].sort().join(":");
}

router.get("/conversations", authRequired, async (req, res) => {
  const messages = await Message.find({ $or: [{ sender: req.user._id }, { recipient: req.user._id }] })
    .sort({ createdAt: -1 })
    .populate("sender", "-passwordHash")
    .populate("recipient", "-passwordHash");
  const map = new Map();
  for (const m of messages) {
    if (!map.has(m.conversationId)) {
      const other = String(m.sender._id) === String(req.user._id) ? m.recipient : m.sender;
      map.set(m.conversationId, { conversationId: m.conversationId, participant: other, lastMessage: m, unread: 0 });
    }
    if (String(m.recipient._id) === String(req.user._id) && !m.readAt) map.get(m.conversationId).unread += 1;
  }
  res.json({ items: [...map.values()] });
});

router.get("/:conversationId", authRequired, async (req, res) => {
  const cid = req.params.conversationId;
  if (!cid.split(":").includes(String(req.user._id))) return res.status(403).json({ error: "Not authorized" });
  const items = await Message.find({ conversationId: cid }).sort({ createdAt: 1 }).populate("sender", "-passwordHash");
  await Message.updateMany({ conversationId: cid, recipient: req.user._id, readAt: null }, { $set: { readAt: new Date() } });
  res.json({ items });
});

router.post("/", authRequired, async (req, res) => {
  const { recipientId, text } = req.body || {};
  if (!recipientId || !text?.trim()) return res.status(400).json({ error: "Recipient and message text are required" });
  const recipient = await User.findById(recipientId);
  if (!recipient) return res.status(404).json({ error: "Recipient not found" });
  const cid = conversationId(req.user._id, recipient._id);
  const message = await Message.create({ sender: req.user._id, recipient: recipient._id, conversationId: cid, text: String(text).trim() });
  await message.populate("sender", "-passwordHash");
  req.app.get("io")?.to(`user:${recipient._id}`).emit("message:new", message);
  res.status(201).json({ message });
});

export default router;
