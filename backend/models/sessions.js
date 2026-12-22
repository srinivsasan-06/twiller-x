import mongoose from "mongoose";

const LoginHistorySchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    browser: { type: String, default: "Unknown" },
    browserVersion: { type: String, default: "" },
    os: { type: String, default: "Unknown" },
    device: { type: String, default: "Desktop/Laptop" },
    ip: { type: String, default: "" },
    loginAt: { type: Date, default: Date.now },
    sessionId: { type: String, required: true, index: true },
    authMethod: { type: String, default: "password" },
    userAgent: { type: String, default: "" },
    loggedOutAt: { type: Date, default: null },
  },
  { timestamps: true }
);
LoginHistorySchema.index({ user: 1, loginAt: -1 });

const UserSessionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    sessionId: { type: String, required: true, unique: true, index: true },
    tokenHash: { type: String, required: true },
    loginHistory: { type: mongoose.Schema.Types.ObjectId, ref: "LoginHistory", default: null },
    createdAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const LoginHistory = mongoose.models.LoginHistory || mongoose.model("LoginHistory", LoginHistorySchema);
export const UserSession = mongoose.models.UserSession || mongoose.model("UserSession", UserSessionSchema);
