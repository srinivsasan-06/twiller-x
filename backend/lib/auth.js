import jwt from "jsonwebtoken";
import { config } from "../config.js";
import { UserSession } from "../models/sessions.js";
import User from "../models/user.js";

export function signToken(payload, expiresIn = "7d") {
  return jwt.sign(payload, config.jwtSecret, { expiresIn });
}

export function verifyToken(token) {
  return jwt.verify(token, config.jwtSecret);
}

export function extractBearer(req) {
  const header = req.headers.authorization || "";
  if (header.startsWith("Bearer ")) return header.slice(7).trim();
  return req.cookies?.twiller_token || "";
}

export async function authRequired(req, res, next) {
  try {
    const token = extractBearer(req);
    if (!token) return res.status(401).json({ error: "Authentication required" });
    const decoded = verifyToken(token);
    const session = await UserSession.findOne({ sessionId: decoded.sid, revokedAt: null });
    if (!session) return res.status(401).json({ error: "Session is invalid or has been revoked" });
    const user = await User.findById(decoded.sub);
    if (!user) return res.status(401).json({ error: "User no longer exists" });
    req.user = user;
    req.session = session;
    req.token = token;
    next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

export function optionalAuth(req, res, next) {
  const token = extractBearer(req);
  if (!token) return next();
  return authRequired(req, res, (err) => (err ? next() : next()));
}
