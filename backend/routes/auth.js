import express from "express";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import User from "../models/user.js";
import { LoginHistory, UserSession } from "../models/sessions.js";
import { PasswordResetRequest } from "../models/otp.js";
import { Subscription } from "../models/billing.js";
import { NotificationPreference } from "../models/features.js";
import { authRequired, signToken, verifyToken } from "../lib/auth.js";
import { generateAlphabetPassword, generateSessionId } from "../lib/utils.js";
import { issueOtp, verifyOtp } from "../lib/otpService.js";
import { parseUserAgent, clientIp } from "../lib/ua.js";
import { istDateKey, windows } from "../lib/time.js";
import { now } from "../lib/clock.js";

const router = express.Router();

async function createSession(req, user, authMethod, ua) {
  const sessionId = generateSessionId();
  const token = signToken({ sub: String(user._id), sid: sessionId });
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const history = await LoginHistory.create({
    user: user._id,
    browser: ua.browser,
    browserVersion: ua.browserVersion,
    os: ua.os,
    device: ua.device,
    ip: clientIp(req),
    loginAt: now(),
    sessionId,
    authMethod,
    userAgent: ua.userAgent,
  });
  await UserSession.create({
    user: user._id,
    sessionId,
    tokenHash,
    loginHistory: history._id,
    expiresAt: new Date(now().getTime() + 7 * 24 * 3600 * 1000),
  });
  return { token, sessionId, history };
}

function publicUser(user) {
  const obj = user.toObject ? user.toObject() : { ...user };
  delete obj.passwordHash;
  delete obj.__v;
  return obj;
}

router.post("/register", async (req, res) => {
  try {
    const { email, username, displayName, password, phone } = req.body || {};
    if (!email || !username || !displayName || !password) {
      return res.status(400).json({ error: "Email, username, display name and password are required" });
    }
    if (String(password).length < 8) {
      return res.status(400).json({ error: "Password must be at least 8 characters" });
    }
    const normalizedEmail = String(email).trim().toLowerCase();
    const normalizedUsername = String(username).trim().toLowerCase();
    const exists = await User.findOne({ $or: [{ email: normalizedEmail }, { username: normalizedUsername }] });
    if (exists) return res.status(409).json({ error: "Email or username already in use" });

    const avatar = req.body.avatar || `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(displayName)}`;
    const user = await User.create({
      email: normalizedEmail,
      username: normalizedUsername,
      displayName: String(displayName).trim(),
      passwordHash: await bcrypt.hash(String(password), 12),
      phone: phone ? String(phone).trim() : "",
      avatar,
    });
    await Subscription.create({ user: user._id, planKey: "free" });
    await NotificationPreference.create({ user: user._id });
    res.status(201).json({ user: publicUser(user) });
  } catch (err) {
    res.status(err.code === 11000 ? 409 : 400).json({ error: err.message });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { identifier, password } = req.body || {};
    if (!identifier || !password) return res.status(400).json({ error: "Identifier and password are required" });
    const id = String(identifier).trim().toLowerCase();
    const user = await User.findOne({ $or: [{ email: id }, { username: id }, { phone: id }] });
    if (!user || !user.passwordHash || !(await bcrypt.compare(String(password), user.passwordHash))) {
      return res.status(401).json({ error: "Invalid credentials" });
    }
    const ua = parseUserAgent(req.headers["user-agent"]);
    if (ua.device === "Mobile" && !windows.mobileLogin().allowed) {
      return res.status(403).json({
        error: "Mobile login is available only between 10:00 AM and 1:00 PM IST.",
        timeWindow: windows.mobileLogin(),
      });
    }
    if (ua.browser === "Microsoft Edge") {
      const session = await createSession(req, user, "password (Microsoft Edge, no email OTP)", ua);
      return res.json({ token: session.token, user: publicUser(user), sessionId: session.sessionId, browser: ua });
    }
    await issueOtp({ user, destination: user.email, channel: "email", purpose: "login" });
    return res.json({
      requiresOtp: true,
      method: "email",
      destination: user.email.replace(/(.{2})(.*)(@.*)/, "$1***$3"),
      browser: ua.browser,
      message: "An OTP has been sent to your registered email",
    });
  } catch (err) {
    res.status(500).json({ error: "Login failed" });
  }
});

router.post("/verify-login-otp", async (req, res) => {
  try {
    const { identifier, code } = req.body || {};
    if (!identifier || !code) return res.status(400).json({ error: "Identifier and OTP are required" });
    const id = String(identifier).trim().toLowerCase();
    const user = await User.findOne({ $or: [{ email: id }, { username: id }, { phone: id }] });
    if (!user) return res.status(404).json({ error: "User not found" });
    const result = await verifyOtp({ destination: user.email, purpose: "login", code: String(code).trim() });
    if (!result.ok) return res.status(400).json({ error: result.reason, remaining: result.remaining });
    const ua = parseUserAgent(req.headers["user-agent"]);
    if (ua.device === "Mobile" && !windows.mobileLogin().allowed) {
      return res.status(403).json({ error: "Mobile login is available only between 10:00 AM and 1:00 PM IST." });
    }
    const session = await createSession(req, user, "password + email OTP", ua);
    res.json({ token: session.token, user: publicUser(user), sessionId: session.sessionId, browser: ua });
  } catch (err) {
    res.status(500).json({ error: "OTP verification failed" });
  }
});

router.post("/logout", authRequired, async (req, res) => {
  await UserSession.updateOne({ sessionId: req.session.sessionId }, { $set: { revokedAt: now() } });
  await LoginHistory.updateOne({ sessionId: req.session.sessionId }, { $set: { loggedOutAt: now() } });
  res.json({ ok: true });
});

router.get("/me", authRequired, (req, res) => res.json({ user: publicUser(req.user) }));

router.patch("/me", authRequired, async (req, res) => {
  const allowed = ["displayName", "bio", "location", "website", "avatar", "coverImage", "privateAccount", "protected", "sensitiveContent", "discoverableByEmail"];
  const updates = {};
  for (const k of allowed) if (req.body[k] !== undefined) updates[k] = req.body[k];
  const user = await User.findByIdAndUpdate(req.user._id, { $set: updates }, { new: true });
  res.json({ user: publicUser(user) });
});

router.get("/login-history", authRequired, async (req, res) => {
  const items = await LoginHistory.find({ user: req.user._id }).sort({ loginAt: -1 }).limit(100);
  res.json({
    items: items.map((i) => ({ ...i.toObject(), current: i.sessionId === req.session.sessionId })),
    detectionDisclaimer: "Browser and device detection relies on User-Agent headers, which can be spoofed and is not a strong security boundary.",
  });
});

router.get("/sessions", authRequired, async (req, res) => {
  const sessions = await UserSession.find({ user: req.user._id, revokedAt: null }).sort({ createdAt: -1 });
  res.json({ items: sessions });
});

router.delete("/sessions/:sessionId", authRequired, async (req, res) => {
  const sid = req.params.sessionId;
  await UserSession.updateOne({ user: req.user._id, sessionId: sid }, { $set: { revokedAt: now() } });
  await LoginHistory.updateOne({ user: req.user._id, sessionId: sid }, { $set: { loggedOutAt: now() } });
  res.json({ ok: true });
});

router.post("/forgot-password", async (req, res) => {
  try {
    const { identifier } = req.body || {};
    if (!identifier) return res.status(400).json({ error: "Email or mobile number is required" });
    const id = String(identifier).trim().toLowerCase();
    const user = await User.findOne({ $or: [{ email: id }, { phone: id }] });
    if (!user) return res.status(404).json({ error: "No account found with that email or mobile number" });
    const today = istDateKey();
    const existing = await PasswordResetRequest.findOne({ user: user._id, istDate: today });
    if (existing) {
      return res.status(429).json({ error: "You can use this option only one time per day." });
    }
    const isEmail = id === user.email;
    const channel = isEmail ? "email" : "sms";
    const destination = isEmail ? user.email : user.phone;
    if (!destination) return res.status(400).json({ error: "No verified channel available for this account" });
    const { record } = await issueOtp({ user, destination, channel, purpose: "password-reset" });
    await PasswordResetRequest.create({ user: user._id, istDate: today, channel, otp: record._id });
    res.json({
      ok: true,
      method: channel,
      destination: isEmail ? destination.replace(/(.{2})(.*)(@.*)/, "$1***$3") : destination.replace(/(\d{2})\d+(\d{4})/, "$1****$2"),
      message: `A password reset OTP was sent via ${channel}`,
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post("/verify-reset-otp", async (req, res) => {
  try {
    const { identifier, code } = req.body || {};
    if (!identifier || !code) return res.status(400).json({ error: "Identifier and OTP are required" });
    const id = String(identifier).trim().toLowerCase();
    const user = await User.findOne({ $or: [{ email: id }, { phone: id }] });
    if (!user) return res.status(404).json({ error: "Account not found" });
    const destination = id === user.email ? user.email : user.phone;
    const result = await verifyOtp({ destination, purpose: "password-reset", code: String(code).trim() });
    if (!result.ok) return res.status(400).json({ error: result.reason, remaining: result.remaining });
    const resetToken = signToken({ sub: String(user._id), purpose: "password-reset", otpId: String(result.record._id) }, "15m");
    res.json({ ok: true, resetToken });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post("/reset-password", async (req, res) => {
  try {
    const { resetToken, newPassword, generate } = req.body || {};
    if (!resetToken) return res.status(400).json({ error: "Reset token is required" });
    let decoded;
    try { decoded = verifyToken(resetToken); }
    catch { return res.status(400).json({ error: "Invalid or expired reset token" }); }
    if (decoded.purpose !== "password-reset") return res.status(400).json({ error: "Invalid reset token" });

    let password = newPassword;
    if (generate) {
      password = generateAlphabetPassword(16);
    } else {
      if (!password || String(password).length < 8) return res.status(400).json({ error: "Password must be at least 8 characters" });
    }
    const user = await User.findById(decoded.sub);
    if (!user) return res.status(404).json({ error: "User not found" });
    user.passwordHash = await bcrypt.hash(password, 12);
    user.passwordChangedAt = now();
    await user.save();
    await UserSession.updateMany({ user: user._id, revokedAt: null }, { $set: { revokedAt: now() } });
    await PasswordResetRequest.updateMany(
      { user: user._id, istDate: istDateKey() },
      { $set: { completedAt: now() } }
    );
    res.json({ ok: true, generatedPassword: generate ? password : undefined, message: "Password updated. Please sign in." });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
