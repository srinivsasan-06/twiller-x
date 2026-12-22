import { OtpVerification } from "../models/otp.js";
import { generateOtp, hashOtp } from "./utils.js";
import { sendOtpEmail } from "./mailer.js";
import { sendOtpSms } from "./sms.js";
import { now } from "./clock.js";

export async function issueOtp({ user = null, destination, channel, purpose, ttlMinutes = 10, meta = {} }) {
  await OtpVerification.updateMany(
    { destination, purpose, consumedAt: null },
    { $set: { consumedAt: new Date() } }
  );
  const code = generateOtp(6);
  const record = await OtpVerification.create({
    user: user?._id || null,
    destination,
    channel,
    purpose,
    codeHash: hashOtp(code),
    expiresAt: new Date(now().getTime() + ttlMinutes * 60000),
    meta,
  });
  if (channel === "email") await sendOtpEmail(destination, code, purpose);
  else await sendOtpSms(destination, code, purpose);
  return { record, code, dev: channel === "email" ? !process.env.SMTP_HOST : !process.env.TWILIO_ACCOUNT_SID };
}

export async function verifyOtp({ destination, purpose, code }) {
  const record = await OtpVerification.findOne({
    destination,
    purpose,
    consumedAt: null,
    expiresAt: { $gt: now() },
  }).sort({ createdAt: -1 });

  if (!record) return { ok: false, reason: "OTP expired or not found" };
  if (record.attempts >= record.maxAttempts) {
    record.consumedAt = now();
    await record.save();
    return { ok: false, reason: "Too many OTP attempts" };
  }
  if (record.codeHash !== hashOtp(code)) {
    record.attempts += 1;
    await record.save();
    return { ok: false, reason: "Invalid OTP", remaining: record.maxAttempts - record.attempts };
  }
  record.consumedAt = now();
  await record.save();
  return { ok: true, record };
}
