import crypto from "crypto";
import { config, isProduction } from "../config.js";

export function hashOtp(code) {
  return crypto.createHmac("sha256", config.jwtSecret).update(String(code)).digest("hex");
}

export function generateOtp(length = 6) {
  const n = crypto.randomInt(0, 10 ** length);
  return String(n).padStart(length, "0");
}

export function generateSessionId() {
  return crypto.randomUUID();
}

export function generateInvoiceNumber() {
  const d = new Date();
  const ymd = `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}${String(d.getUTCDate()).padStart(2, "0")}`;
  return `INV-${ymd}-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
}

export function generateAlphabetPassword(length = 16) {
  const upper = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const lower = "abcdefghijklmnopqrstuvwxyz";
  const alphabet = upper + lower;
  const bytes = crypto.randomBytes(length * 2);
  const chars = [];
  for (const b of bytes) {
    if (chars.length >= length) break;
    chars.push(alphabet[b % alphabet.length]);
  }
  while (chars.length < length) chars.push(alphabet[crypto.randomInt(alphabet.length)]);
  if (!chars.some((c) => c >= "A" && c <= "Z")) chars[crypto.randomInt(length)] = upper[crypto.randomInt(upper.length)];
  if (!chars.some((c) => c >= "a" && c <= "z")) chars[crypto.randomInt(length)] = lower[crypto.randomInt(lower.length)];
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  const password = chars.join("");
  if (isProduction && !/[A-Z]/.test(password) && !/[a-z]/.test(password)) {
    throw new Error("Password generation failed");
  }
  return password;
}

export function httpStatusForError(err) {
  if (err.name === "ValidationError") return 400;
  if (err.code === 11000) return 409;
  if (err.name === "CastError") return 400;
  return err.status || 500;
}
