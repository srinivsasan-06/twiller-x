import mongoose from "mongoose";

const TweetSchema = new mongoose.Schema(
  {
    author: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    content: { type: String, default: "", maxlength: 280 },
    hashtags: [{ type: String, lowercase: true, index: true }],
    mentions: [{ type: String, lowercase: true }],
    media: {
      type: [{ kind: { type: String, enum: ["image", "video", "audio", "gif"] }, url: String, mimeType: String, duration: Number, caption: String, size: Number }],
      default: [],
    },
    image: { type: String, default: null },
    video: { type: String, default: null },
    audio: { type: String, default: null },
    audioDuration: { type: Number, default: null },
    audioCaption: { type: String, default: "" },
    poll: {
      question: String,
      options: [{ label: String, votes: { type: Number, default: 0 } }],
      endsAt: Date,
    },
    replyTo: { type: mongoose.Schema.Types.ObjectId, ref: "Tweet", default: null, index: true },
    quoteOf: { type: mongoose.Schema.Types.ObjectId, ref: "Tweet", default: null },
    repostOf: { type: mongoose.Schema.Types.ObjectId, ref: "Tweet", default: null },
    visibility: { type: String, enum: ["public", "followers", "mentioned"], default: "public" },
    likesCount: { type: Number, default: 0 },
    repostsCount: { type: Number, default: 0 },
    repliesCount: { type: Number, default: 0 },
    quotesCount: { type: Number, default: 0 },
    bookmarksCount: { type: Number, default: 0 },
    viewsCount: { type: Number, default: 0 },
    likedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    retweetedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

TweetSchema.index({ content: "text" });
TweetSchema.index({ hashtags: 1, timestamp: -1 });

TweetSchema.virtual("likes").get(function () { return this.likesCount; });
TweetSchema.virtual("retweets").get(function () { return this.repostsCount; });
TweetSchema.virtual("comments").get(function () { return this.repliesCount; });
TweetSchema.set("toJSON", { virtuals: true });
TweetSchema.set("toObject", { virtuals: true });

export default mongoose.models.Tweet || mongoose.model("Tweet", TweetSchema);
