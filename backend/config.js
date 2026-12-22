import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../.env") });
dotenv.config({ path: path.resolve(__dirname, ".env") });

export const config = {
  nodeEnv: process.env.NODE_ENV || "development",
  port: Number(process.env.PORT || 5000),
  databaseUrl: process.env.DATABASE_URL || process.env.MONOGDB_URL || "",
  jwtSecret: process.env.JWT_SECRET || "dev-only-insecure-jwt-secret-change-me",
  sessionSecret: process.env.SESSION_SECRET || "dev-only-insecure-session-secret-change-me",
  appUrl: process.env.APP_URL || "http://localhost:3000",
  timezone: process.env.APP_TIMEZONE || "Asia/Kolkata",
  smtpHost: process.env.SMTP_HOST || "",
  smtpPort: Number(process.env.SMTP_PORT || 587),
  smtpUser: process.env.SMTP_USER || "",
  smtpPass: process.env.SMTP_PASS || "",
  emailFrom: process.env.EMAIL_FROM || "Twiller X <no-reply@twillerx.local>",
  razorpayKeyId: process.env.RAZORPAY_KEY_ID || "",
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || "",
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || "",
  twilioAccountSid: process.env.TWILIO_ACCOUNT_SID || "",
  twilioAuthToken: process.env.TWILIO_AUTH_TOKEN || "",
  twilioPhoneNumber: process.env.TWILIO_PHONE_NUMBER || "",
  cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME || "",
  cloudinaryApiKey: process.env.CLOUDINARY_API_KEY || "",
  cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET || "",
  vapidPublicKey: process.env.VAPID_PUBLIC_KEY || "",
  vapidPrivateKey: process.env.VAPID_PRIVATE_KEY || "",
  paymentWindowStart: Number(process.env.PAYMENT_WINDOW_START ?? 10),
  paymentWindowEnd: Number(process.env.PAYMENT_WINDOW_END ?? 11),
  mobileLoginStart: Number(process.env.MOBILE_LOGIN_START ?? 10),
  mobileLoginEnd: Number(process.env.MOBILE_LOGIN_END ?? 13),
  audioWindowStart: Number(process.env.AUDIO_WINDOW_START ?? 14),
  audioWindowEnd: Number(process.env.AUDIO_WINDOW_END ?? 19),
  tweetLimitResetHour: Number(process.env.TWEET_LIMIT_RESET_HOUR ?? 0),
};

export const isProduction = config.nodeEnv === "production";
export const isTest = config.nodeEnv === "test";

if (isProduction) {
  const required = ["DATABASE_URL", "JWT_SECRET", "SESSION_SECRET", "SMTP_HOST", "SMTP_USER", "SMTP_PASS"];
  const missing = required.filter((k) => !process.env[k]);
  if (missing.length) {
    console.error("Missing required production environment variables:", missing.join(", "));
    process.exit(1);
  }
  // Payments fail closed with a 503 (see lib/payment.js) instead of blocking startup.
  const missingPayments = ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "RAZORPAY_WEBHOOK_SECRET"].filter((k) => !process.env[k]);
  if (missingPayments.length) {
    console.warn("Payments disabled; missing:", missingPayments.join(", "));
  }
}
