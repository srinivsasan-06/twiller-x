import mongoose from "mongoose";

const Base = (name) =>
  new mongoose.Schema(
    {
      user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
      tweet: { type: mongoose.Schema.Types.ObjectId, ref: "Tweet", required: true, index: true },
      createdAt: { type: Date, default: Date.now },
    },
    { timestamps: true }
  );

const LikeSchema = Base("Like");
LikeSchema.index({ user: 1, tweet: 1 }, { unique: true });
const RepostSchema = Base("Repost");
RepostSchema.add({ isQuote: { type: Boolean, default: false } });
RepostSchema.index({ user: 1, tweet: 1 }, { unique: true });
const BookmarkSchema = Base("Bookmark");
BookmarkSchema.index({ user: 1, tweet: 1 }, { unique: true });

export const Like = mongoose.models.Like || mongoose.model("Like", LikeSchema);
export const Repost = mongoose.models.Repost || mongoose.model("Repost", RepostSchema);
export const Bookmark = mongoose.models.Bookmark || mongoose.model("Bookmark", BookmarkSchema);
