import mongoose from "mongoose";

const CommentSchema = new mongoose.Schema(
  {
    tweet: { type: mongoose.Schema.Types.ObjectId, ref: "Tweet", required: true, index: true },
    author: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    content: { type: String, required: true, maxlength: 280 },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export default mongoose.models.Comment || mongoose.model("Comment", CommentSchema);
