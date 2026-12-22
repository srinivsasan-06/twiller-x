import mongoose from "mongoose";

const FollowSchema = new mongoose.Schema(
  {
    follower: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    following: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);
FollowSchema.index({ follower: 1, following: 1 }, { unique: true });

const MessageSchema = new mongoose.Schema(
  {
    sender: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    conversationId: { type: String, required: true, index: true },
    text: { type: String, default: "" },
    mediaUrl: { type: String, default: "" },
    readAt: { type: Date, default: null },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);
MessageSchema.index({ conversationId: 1, createdAt: 1 });

export const Follow = mongoose.models.Follow || mongoose.model("Follow", FollowSchema);
export const Message = mongoose.models.Message || mongoose.model("Message", MessageSchema);
