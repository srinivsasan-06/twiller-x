import express from "express";
import multer from "multer";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { authRequired } from "../lib/auth.js";

const router = express.Router();
const dir = path.resolve(process.cwd(), "uploads", "media");
if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ok = ["image/jpeg", "image/png", "image/gif", "image/webp"].includes(file.mimetype);
    cb(ok ? null : new Error("Only images (JPG, PNG, GIF, WebP) are allowed"), ok);
  },
});

router.post("/media", authRequired, (req, res, next) => {
  upload.single("file")(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message });
    next();
  });
}, (req, res) => {
  if (!req.file) return res.status(400).json({ error: "File required" });
  const ext = { "image/jpeg": ".jpg", "image/png": ".png", "image/gif": ".gif", "image/webp": ".webp" }[req.file.mimetype] || ".bin";
  const name = `${crypto.randomUUID()}${ext}`;
  fs.writeFileSync(path.join(dir, name), req.file.buffer);
  res.status(201).json({ url: `/uploads/media/${name}` });
});

export default router;
