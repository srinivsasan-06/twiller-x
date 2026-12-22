import mongoose from "mongoose";

const AudioUploadSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    authorizationToken: { type: String, required: true, unique: true },
    authorizedAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
    filename: String,
    mimeType: String,
    size: Number,
    duration: Number,
    url: String,
    caption: String,
    tweet: { type: mongoose.Schema.Types.ObjectId, ref: "Tweet", default: null },
    uploadWindowIST: String,
  },
  { timestamps: true }
);

const NotificationSchema = new mongoose.Schema(
  {
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    type: { type: String, enum: ["tweet", "like", "repost", "reply", "follow", "message", "system"], required: true },
    tweet: { type: mongoose.Schema.Types.ObjectId, ref: "Tweet", default: null },
    title: { type: String, required: true },
    body: { type: String, default: "" },
    link: { type: String, default: "" },
    read: { type: Boolean, default: false, index: true },
    deliveredChannels: [{ type: String, enum: ["in-app", "browser", "push"] }],
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);
NotificationSchema.index({ recipient: 1, createdAt: -1 });

const NotificationPreferenceSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true, index: true },
    browserNotifications: { type: Boolean, default: false },
    cricketNotifications: { type: Boolean, default: true },
    scienceNotifications: { type: Boolean, default: true },
    permissionStatus: { type: String, enum: ["default", "granted", "denied", "unsupported"], default: "default" },
    deliveredKeys: [{ type: String }],
  },
  { timestamps: true }
);

const LanguagePreferenceSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true, index: true },
    language: { type: String, enum: ["en", "es", "hi", "pt", "zh", "fr"], default: "en" },
    updatedAt: { type: Date, default: Date.now },
    changedVia: { type: String, default: "default" },
  },
  { timestamps: true }
);

const TweetUsageLimitSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    istDate: { type: String, required: true },
    count: { type: Number, default: 0 },
    limit: { type: Number, required: true },
    planKey: { type: String, required: true },
  },
  { timestamps: true }
);
TweetUsageLimitSchema.index({ user: 1, istDate: 1 }, { unique: true });

export const AudioUpload = mongoose.models.AudioUpload || mongoose.model("AudioUpload", AudioUploadSchema);
export const Notification = mongoose.models.Notification || mongoose.model("Notification", NotificationSchema);
export const NotificationPreference = mongoose.models.NotificationPreference || mongoose.model("NotificationPreference", NotificationPreferenceSchema);
export const LanguagePreference = mongoose.models.LanguagePreference || mongoose.model("LanguagePreference", LanguagePreferenceSchema);
export const TweetUsageLimit = mongoose.models.TweetUsageLimit || mongoose.model("TweetUsageLimit", TweetUsageLimitSchema);
