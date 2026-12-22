import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { rateLimit } from "express-rate-limit";
import path from "path";
import User from "./models/user.js";
import Tweet from "./models/tweet.js";
import { config, isProduction, isTest } from "./config.js";
import { authRouterLegacy } from "./routes/legacy.js";
import authRoutes from "./routes/auth.js";
import tweetRoutes from "./routes/tweets.js";
import paymentRoutes, { ensurePlans, invoiceRouter } from "./routes/payments.js";
import audioRoutes from "./routes/audio.js";
import notificationRoutes from "./routes/notifications.js";
import languageRoutes from "./routes/language.js";
import userRoutes from "./routes/users.js";
import messageRoutes from "./routes/messages.js";
import devRoutes from "./routes/dev.js";
import uploadRoutes from "./routes/uploads.js";
import { httpStatusForError, generateAlphabetPassword } from "./lib/utils.js";
import bcrypt from "bcryptjs";
import { Subscription } from "./models/billing.js";
import { NotificationPreference } from "./models/features.js";

export function createApp() {
  const app = express();
  app.set("trust proxy", 1);
  app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: { policy: "cross-origin" } }));
  app.use(cors({
    origin: (origin, cb) => cb(null, !origin || origin === config.appUrl || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)),
    credentials: true,
  }));
  app.use(cookieParser());
  app.use(express.json({ limit: "10mb", verify: (req, res, buf) => { req.rawBody = buf.toString("utf8"); } }));
  app.use(express.urlencoded({ extended: true, limit: "10mb" }));
  app.use("/uploads", express.static(path.resolve(process.cwd(), "uploads")));

  const limiter = rateLimit({
    windowMs: 60 * 1000,
    limit: isTest ? 10000 : 300,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => req.path === "/api/payments/webhook",
  });
  app.use("/api", limiter);

  app.get("/", (req, res) => res.json({ name: "Twiller X API", status: "ok", version: "2.0.0" }));
  app.get("/api/health", (req, res) => res.json({ status: "ok", time: new Date().toISOString() }));

  app.use("/api/auth", authRoutes);
  app.use("/api/tweets", tweetRoutes);
  app.use("/api/subscriptions", paymentRoutes);
  app.use("/api/payments", paymentRoutes);
  app.use("/api/invoices", invoiceRouter);
  app.use("/api/audio", audioRoutes);
  app.use("/api/notifications", notificationRoutes);
  app.use("/api/language", languageRoutes);
  app.use("/api/users", userRoutes);
  app.use("/api/messages", messageRoutes);
  app.use("/api/uploads", uploadRoutes);
  app.use("/api/dev", devRoutes);

  authRouterLegacy(app);

  app.use((err, req, res, next) => {
    console.error(err);
    res.status(httpStatusForError(err)).json({ error: err.message || "Internal server error" });
  });

  return app;
}

export async function initializeData() {
  await ensurePlans();
}
