import mongoose from "mongoose";

const SubscriptionPlanSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, enum: ["free", "bronze", "silver", "gold"] },
    name: { type: String, required: true },
    priceInr: { type: Number, required: true },
    pricePaise: { type: Number, required: true },
    tweetLimit: { type: Number, required: true },
    features: [String],
    accent: { type: String, default: "" },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const SubscriptionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true, index: true },
    planKey: { type: String, enum: ["free", "bronze", "silver", "gold"], default: "free" },
    status: { type: String, enum: ["active", "expired", "cancelled"], default: "active" },
    startsAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, default: null },
    payment: { type: mongoose.Schema.Types.ObjectId, ref: "Payment", default: null },
  },
  { timestamps: true }
);

const PaymentSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    planKey: { type: String, required: true },
    amount: { type: Number, required: true },
    currency: { type: String, default: "INR" },
    status: { type: String, enum: ["created", "verified", "failed", "refunded"], default: "created", index: true },
    razorpayOrderId: { type: String, required: true, unique: true, index: true },
    razorpayPaymentId: { type: String },
    razorpaySignature: { type: String, default: null },
    method: { type: String, default: "" },
    paidAt: { type: Date, default: null },
    initiatedAt: { type: Date, default: Date.now },
    gatewayMode: { type: String, default: "razorpay" },
  },
  { timestamps: true }
);

const InvoiceSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    payment: { type: mongoose.Schema.Types.ObjectId, ref: "Payment", required: true, unique: true },
    invoiceNumber: { type: String, required: true, unique: true },
    customerName: String,
    customerEmail: String,
    planName: String,
    amountPaid: Number,
    transactionId: String,
    paymentDate: Date,
    subscriptionStart: Date,
    subscriptionExpiry: Date,
    pdfPath: { type: String, default: "" },
    emailedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

PaymentSchema.index(
  { razorpayPaymentId: 1 },
  { unique: true, partialFilterExpression: { razorpayPaymentId: { $type: "string" } } }
);

export const SubscriptionPlan = mongoose.models.SubscriptionPlan || mongoose.model("SubscriptionPlan", SubscriptionPlanSchema);
export const Subscription = mongoose.models.Subscription || mongoose.model("Subscription", SubscriptionSchema);
export const Payment = mongoose.models.Payment || mongoose.model("Payment", PaymentSchema);
export const Invoice = mongoose.models.Invoice || mongoose.model("Invoice", InvoiceSchema);
