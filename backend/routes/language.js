import express from "express";
import { LanguagePreference } from "../models/features.js";
import User from "../models/user.js";
import { authRequired } from "../lib/auth.js";
import { issueOtp, verifyOtp } from "../lib/otpService.js";

const router = express.Router();
export const SUPPORTED_LANGUAGES = [
  { code: "en", name: "English", native: "English", channel: "sms" },
  { code: "es", name: "Spanish", native: "Español", channel: "sms" },
  { code: "hi", name: "Hindi", native: "हिन्दी", channel: "sms" },
  { code: "pt", name: "Portuguese", native: "Português", channel: "sms" },
  { code: "zh", name: "Chinese (Simplified)", native: "简体中文", channel: "sms" },
  { code: "fr", name: "French", native: "Français", channel: "email" },
];

router.get("/current", authRequired, async (req, res) => {
  let pref = await LanguagePreference.findOne({ user: req.user._id });
  if (!pref) pref = await LanguagePreference.create({ user: req.user._id, language: req.user.language || "en" });
  res.json({ language: pref.language, preference: pref, available: SUPPORTED_LANGUAGES });
});

router.post("/send-otp", authRequired, async (req, res) => {
  const { language } = req.body || {};
  const lang = SUPPORTED_LANGUAGES.find((l) => l.code === language);
  if (!lang) return res.status(400).json({ error: "Unsupported language" });
  const channel = lang.channel;
  const destination = channel === "email" ? req.user.email : req.user.phone;
  if (!destination) {
    return res.status(400).json({ error: "A registered mobile number is required to verify this language. Add it in Settings first." });
  }
  await issueOtp({ user: req.user, destination, channel, purpose: "language", meta: { language } });
  res.json({
    ok: true,
    channel,
    language: lang.code,
    destination: channel === "email"
      ? destination.replace(/(.{2})(.*)(@.*)/, "$1***$3")
      : destination.replace(/(\d{2})\d+(\d{4})/, "$1****$2"),
    message: `OTP sent via ${channel === "email" ? "email" : "SMS"} to confirm ${lang.name}`,
  });
});

router.post("/verify-otp", authRequired, async (req, res) => {
  const { language, code } = req.body || {};
  const lang = SUPPORTED_LANGUAGES.find((l) => l.code === language);
  if (!lang || !code) return res.status(400).json({ error: "Language and OTP are required" });
  const channel = lang.channel;
  const destination = channel === "email" ? req.user.email : req.user.phone;
  if (!destination) return res.status(400).json({ error: "No registered destination for verification" });
  const result = await verifyOtp({ destination, purpose: "language", code: String(code).trim() });
  if (!result.ok) {
    const current = await LanguagePreference.findOne({ user: req.user._id });
    return res.status(400).json({ error: result.reason, remaining: result.remaining, language: current?.language || "en", retainedPrevious: true });
  }
  await LanguagePreference.findOneAndUpdate(
    { user: req.user._id },
    { $set: { language: lang.code, changedVia: `${channel}-otp`, updatedAt: new Date() } },
    { upsert: true }
  );
  await User.updateOne({ _id: req.user._id }, { $set: { language: lang.code } });
  res.json({ ok: true, language: lang.code, message: `${lang.name} applied` });
});

export default router;
