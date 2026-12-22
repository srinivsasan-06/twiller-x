import mongoose from "mongoose";

const UserSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    displayName: { type: String, required: true, trim: true },
    avatar: { type: String, default: "" },
    coverImage: { type: String, default: "" },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    phone: { type: String, default: "", index: true, sparse: true },
    passwordHash: { type: String, default: "" },
    bio: { type: String, default: "" },
    location: { type: String, default: "" },
    website: { type: String, default: "" },
    verified: { type: Boolean, default: false },
    language: { type: String, default: "en", enum: ["en", "es", "hi", "pt", "zh", "fr"] },
    privateAccount: { type: Boolean, default: false },
    protected: { type: Boolean, default: false },
    sensitiveContent: { type: Boolean, default: false },
    discoverableByEmail: { type: Boolean, default: true },
    authProvider: { type: String, default: "local" },
    joinedDate: { type: Date, default: Date.now },
    passwordChangedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

UserSchema.methods.toPublic = function () {
  const obj = this.toObject();
  delete obj.passwordHash;
  delete obj.__v;
  return obj;
};

export default mongoose.models.User || mongoose.model("User", UserSchema);
