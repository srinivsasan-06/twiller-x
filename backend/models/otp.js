import mongoose from "mongoose";

const OtpVerificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
    destination: { type: String, required: true, index: true },
    channel: { type: String, enum: ["email", "sms"], required: true },
    purpose: {
      type: String,
      enum: ["login", "audio-upload", "language", "password-reset", "register"],
      required: true,
      index: true,
    },
    codeHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 5 },
    consumedAt: { type: Date, default: null },
    meta: { type: mongoose.Schema.Types.Mixed, default: {} },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);
OtpVerificationSchema.index({ destination: 1, purpose: 1, createdAt: -1 });

const PasswordResetRequestSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    istDate: { type: String, required: true },
    channel: { type: String, enum: ["email", "sms"], required: true },
    otp: { type: mongoose.Schema.Types.ObjectId, ref: "OtpVerification" },
    completedAt: { type: Date, default: null },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);
PasswordResetRequestSchema.index({ user: 1, istDate: 1 }, { unique: true });

export const OtpVerification = mongoose.models.OtpVerification || mongoose.model("OtpVerification", OtpVerificationSchema);
export const PasswordResetRequest = mongoose.models.PasswordResetRequest || mongoose.model("PasswordResetRequest", PasswordResetRequestSchema);
