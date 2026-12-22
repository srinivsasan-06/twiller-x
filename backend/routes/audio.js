import express from "express";
import multer from "multer";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { parseBuffer } from "music-metadata";
import { AudioUpload } from "../models/features.js";
import { authRequired, verifyToken } from "../lib/auth.js";
import { issueOtp, verifyOtp } from "../lib/otpService.js";
import { windows } from "../lib/time.js";
import { now } from "../lib/clock.js";
import { signToken } from "../lib/auth.js";

const router = express.Router();
const MAX_SIZE = 100 * 1024 * 1024;
const MAX_DURATION = 300;
const ALLOWED_MIME = ["audio/mpeg", "audio/mp3", "audio/wav", "audio/x-wav", "audio/mp4", "audio/x-m4a", "audio/m4a", "audio/ogg", "audio/webm", "video/webm"];
const ALLOWED_EXT = [".mp3", ".wav", ".m4a", ".ogg", ".webm"];

const uploadDir = path.resolve(process.cwd(), "uploads", "audio");
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_SIZE },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    if (!ALLOWED_EXT.includes(ext) && !ALLOWED_MIME.includes(file.mimetype)) {
      return cb(new Error("Unsupported audio format. Allowed: MP3, WAV, M4A, OGG, WebM"));
    }
    cb(null, true);
  },
});

router.get("/availability", (req, res) => {
  const w = windows.audio();
  res.json({
    allowed: w.allowed,
    message: "Audio tweets can be posted only between 2:00 PM and 7:00 PM IST.",
    timeWindow: w,
    maxDurationSeconds: MAX_DURATION,
    maxSizeBytes: MAX_SIZE,
    supportedFormats: ["MP3", "WAV", "M4A", "OGG", "WebM"],
  });
});

router.post("/send-otp", authRequired, async (req, res) => {
  try {
    await issueOtp({ user: req.user, destination: req.user.email, channel: "email", purpose: "audio-upload" });
    res.json({
      ok: true,
      destination: req.user.email.replace(/(.{2})(.*)(@.*)/, "$1***$3"),
      audioWindow: windows.audio(),
      message: "OTP sent to your registered email for audio upload authorization",
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/verify-otp", authRequired, async (req, res) => {
  const { code } = req.body || {};
  if (!code) return res.status(400).json({ error: "OTP is required" });
  const result = await verifyOtp({ destination: req.user.email, purpose: "audio-upload", code: String(code).trim() });
  if (!result.ok) return res.status(400).json({ error: result.reason, remaining: result.remaining });
  const authorization = signToken({ sub: String(req.user._id), purpose: "audio-upload", jti: crypto.randomUUID() }, "10m");
  await AudioUpload.create({
    user: req.user._id,
    authorizationToken: authorization,
    expiresAt: new Date(now().getTime() + 10 * 60000),
    uploadWindowIST: windows.audio().currentIST,
  });
  res.json({ ok: true, authorization, expiresInSeconds: 600 });
});

router.post("/upload", authRequired, (req, res, next) => {
  upload.single("file")(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message });
    next();
  });
}, async (req, res) => {
  try {
    const w = windows.audio();
    if (!w.allowed) {
      return res.status(403).json({ error: "Audio tweets can be posted only between 2:00 PM and 7:00 PM IST.", timeWindow: w });
    }
    const authToken = req.body.authorization || req.headers["x-audio-authorization"];
    if (!authToken) return res.status(403).json({ error: "Audio upload authorization required. Verify OTP first." });
    let decoded;
    try { decoded = verifyToken(authToken); } catch { return res.status(403).json({ error: "Authorization expired or invalid" }); }
    if (decoded.purpose !== "audio-upload" || String(decoded.sub) !== String(req.user._id)) {
      return res.status(403).json({ error: "Invalid audio authorization" });
    }
    const authorization = await AudioUpload.findOne({ authorizationToken: authToken, usedAt: null, expiresAt: { $gt: now() } });
    if (!authorization) return res.status(403).json({ error: "Authorization already used or expired" });

    const file = req.file;
    if (!file) return res.status(400).json({ error: "Audio file is required" });
    if (file.size > MAX_SIZE) return res.status(400).json({ error: "Audio file exceeds 100 MB limit" });
    const ext = path.extname(file.originalname || "").toLowerCase();
    if (!ALLOWED_EXT.includes(ext)) return res.status(400).json({ error: "Unsupported audio format" });

    let duration = 0;
    try {
      const meta = await parseBuffer(file.buffer, { mimeType: file.mimetype });
      duration = meta.format.duration || 0;
    } catch {
      return res.status(400).json({ error: "Unable to read audio file metadata; file may be corrupted" });
    }
    if (!duration || duration > MAX_DURATION) {
      return res.status(400).json({ error: "Audio duration must be greater than 0 and at most 5 minutes" });
    }

    const filename = `${crypto.randomUUID()}${ext}`;
    fs.writeFileSync(path.join(uploadDir, filename), file.buffer);
    const url = `/uploads/audio/${filename}`;
    const caption = req.body.caption || "";
    authorization.usedAt = now();
    authorization.filename = filename;
    authorization.mimeType = file.mimetype;
    authorization.size = file.size;
    authorization.duration = duration;
    authorization.url = url;
    authorization.caption = caption;
    await authorization.save();

    res.status(201).json({ ok: true, url, duration, size: file.size, mimeType: file.mimetype, caption });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
