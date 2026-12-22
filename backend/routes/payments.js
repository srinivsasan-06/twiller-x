import express from "express";
import fs from "fs";
import path from "path";
import { SubscriptionPlan, Subscription, Payment, Invoice } from "../models/billing.js";
import { authRequired } from "../lib/auth.js";
import { config } from "../config.js";
import { windows, istHour } from "../lib/time.js";
import { now } from "../lib/clock.js";
import { createOrder, verifySignature, verifyWebhookSignature, getGatewayMode } from "../lib/payment.js";
import { generateInvoiceNumber } from "../lib/utils.js";
import { generateInvoicePdf } from "../lib/invoice.js";
import { sendEmail } from "../lib/mailer.js";
import { getUsage } from "./tweets.js";

const router = express.Router();
const processedWebhooks = new Set();

export async function ensurePlans() {
  const defaults = [
    { key: "free", name: "Free", priceInr: 0, pricePaise: 0, tweetLimit: 1, accent: "#71767B", features: ["1 tweet per day", "Standard profile", "Browser notifications"] },
    { key: "bronze", name: "Bronze", priceInr: 100, pricePaise: 10000, tweetLimit: 3, accent: "#CD7F32", features: ["3 tweets per day", "Bronze badge indicator", "Browser notifications"] },
    { key: "silver", name: "Silver", priceInr: 300, pricePaise: 30000, tweetLimit: 5, accent: "#C0C0C0", features: ["5 tweets per day", "Silver badge indicator", "Browser notifications"] },
    { key: "gold", name: "Gold", priceInr: 1000, pricePaise: 100000, tweetLimit: 1000000, accent: "#FFD700", features: ["Unlimited tweets", "Gold badge indicator", "Priority support"] },
  ];
  for (const plan of defaults) {
    await SubscriptionPlan.findOneAndUpdate({ key: plan.key }, { $setOnInsert: plan }, { upsert: true });
  }
}

async function finalizePayment(payment) {
  if (payment.status === "verified") return { alreadyProcessed: true, payment };
  const plan = await SubscriptionPlan.findOne({ key: payment.planKey });
  const user = await (await import("../models/user.js")).default.findById(payment.user);
  const start = now();
  const expiry = new Date(start.getTime() + 30 * 24 * 3600 * 1000);

  payment.status = "verified";
  payment.paidAt = start;
  await payment.save();

  await Subscription.findOneAndUpdate(
    { user: user._id },
    { $set: { planKey: plan.key, status: "active", startsAt: start, expiresAt: expiry, payment: payment._id } },
    { upsert: true }
  );

  const invoiceNumber = generateInvoiceNumber();
  let invoice = await Invoice.findOne({ payment: payment._id });
  if (!invoice) {
    invoice = await Invoice.create({
      user: user._id,
      payment: payment._id,
      invoiceNumber,
      customerName: user.displayName,
      customerEmail: user.email,
      planName: plan.name,
      amountPaid: payment.amount / 100,
      transactionId: payment.razorpayPaymentId,
      paymentDate: start,
      subscriptionStart: start,
      subscriptionExpiry: expiry,
    });
  }

  const pdfBuffer = await generateInvoicePdf(invoice, user, payment, plan);
  const uploadDir = path.resolve(process.cwd(), "invoices");
  if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
  const pdfPath = path.join(uploadDir, `${invoice.invoiceNumber}.pdf`);
  fs.writeFileSync(pdfPath, pdfBuffer);
  invoice.pdfPath = pdfPath;
  await invoice.save();

  if (config.smtpHost || process.env.NODE_ENV !== "production") {
    try {
      await sendEmail({
        to: user.email,
        subject: `Twiller X Invoice ${invoice.invoiceNumber}`,
        text: `Thank you for subscribing to ${plan.name}.\n\nInvoice: ${invoice.invoiceNumber}\nTransaction ID: ${payment.razorpayPaymentId}\nAmount paid: INR ${(payment.amount / 100).toFixed(2)}\nSubscription start: ${start.toUTCString()}\nSubscription expiry: ${expiry.toUTCString()}\n\nYour PDF invoice is attached.`,
        attachments: [{ filename: `${invoice.invoiceNumber}.pdf`, content: pdfBuffer, contentType: "application/pdf" }],
      });
      invoice.emailedAt = now();
      await invoice.save();
    } catch (err) {
      console.error("Invoice email failed:", err.message);
    }
  }

  return { alreadyProcessed: false, payment, invoice, plan, expiry };
}

router.get("/plans", async (req, res) => {
  await ensurePlans();
  const plans = await SubscriptionPlan.find({ active: true }).sort({ pricePaise: 1 });
  res.json({
    items: plans,
    gatewayMode: getGatewayMode(),
    paymentWindow: {
      start: "10:00 AM IST",
      end: "11:00 AM IST",
      allowed: windows.payments().allowed,
      availability: windows.payments().availability,
      message: "Payments are allowed only between 10:00 AM and 11:00 AM IST.",
    },
  });
});

router.get("/current", authRequired, async (req, res) => {
  await ensurePlans();
  const usage = await getUsage(req.user._id);
  const sub = await Subscription.findOne({ user: req.user._id }).populate("payment");
  res.json({ subscription: sub, usage });
});

router.post("/downgrade", authRequired, async (req, res) => {
  const { planKey } = req.body || {};
  if (!["free", "bronze", "silver"].includes(planKey)) {
    return res.status(400).json({ error: "Only downgrades to Free, Bronze or Silver are allowed without payment" });
  }
  await Subscription.findOneAndUpdate(
    { user: req.user._id },
    { $set: { planKey, status: "active", expiresAt: null, payment: null } },
    { upsert: true }
  );
  res.json({ usage: await getUsage(req.user._id) });
});

router.post("/create-order", authRequired, async (req, res) => {
  await ensurePlans();
  const windowCheck = windows.payments();
  if (!windowCheck.allowed) {
    return res.status(403).json({
      error: "Payments are allowed only between 10:00 AM and 11:00 AM IST.",
      timeWindow: { ...windowCheck, message: "Payments are allowed only between 10:00 AM and 11:00 AM IST." },
    });
  }
  const planKey = req.body.planKey;
  if (!["bronze", "silver", "gold"].includes(planKey)) {
    return res.status(400).json({ error: "Invalid paid plan" });
  }
  const plan = await SubscriptionPlan.findOne({ key: planKey });
  try {
    const receipt = `twillerx_${Date.now()}_${String(req.user._id).slice(-6)}`;
    const order = await createOrder({
      amountPaise: plan.pricePaise,
      receipt,
      notes: { userId: String(req.user._id), planKey },
    });
    const payment = await Payment.create({
      user: req.user._id,
      planKey,
      amount: plan.pricePaise,
      razorpayOrderId: order.id,
      initiatedAt: now(),
      gatewayMode: getGatewayMode(),
    });
    res.json({
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: config.razorpayKeyId || "test_key_id",
      paymentId: String(payment._id),
      plan: { key: plan.key, name: plan.name, priceInr: plan.priceInr },
      gatewayMode: getGatewayMode(),
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message, code: err.code });
  }
});

router.post("/verify", authRequired, async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
    if (!verifySignature(razorpay_order_id, razorpay_payment_id, razorpay_signature)) {
      return res.status(400).json({ error: "Payment signature verification failed" });
    }
    const payment = await Payment.findOne({ razorpayOrderId: razorpay_order_id });
    if (!payment) return res.status(404).json({ error: "Order not found" });
    if (String(payment.user) !== String(req.user._id)) return res.status(403).json({ error: "Order does not belong to this user" });
    if (payment.status === "verified") {
      return res.json({ ok: true, alreadyProcessed: true, subscription: await Subscription.findOne({ user: req.user._id }) });
    }
    const initiatedHour = istHour(payment.initiatedAt);
    if (initiatedHour < config.paymentWindowStart || initiatedHour >= config.paymentWindowEnd) {
      return res.status(403).json({ error: "Payment was not initiated within the permitted 10:00 AM–11:00 AM IST window" });
    }
    const existingTxn = await Payment.findOne({ razorpayPaymentId: razorpay_payment_id });
    if (existingTxn && String(existingTxn._id) !== String(payment._id)) {
      return res.status(409).json({ error: "Duplicate payment detected" });
    }
    payment.razorpayPaymentId = razorpay_payment_id;
    payment.razorpaySignature = razorpay_signature;
    const result = await finalizePayment(payment);
    res.json({
      ok: true,
      plan: result.plan.name,
      subscription: await Subscription.findOne({ user: req.user._id }),
      invoice: result.invoice,
      usage: await getUsage(req.user._id),
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post("/webhook", async (req, res) => {
  const signature = req.headers["x-razorpay-signature"];
  const raw = req.rawBody || JSON.stringify(req.body);
  if (!verifyWebhookSignature(raw, signature)) {
    return res.status(400).json({ error: "Invalid webhook signature" });
  }
  const event = req.body || {};
  const eventId = event.event_id || `${event.event}_${event.payload?.payment?.entity?.id}`;
  if (processedWebhooks.has(eventId)) return res.json({ ok: true, duplicate: true });
  processedWebhooks.add(eventId);

  const entity = event.payload?.payment?.entity;
  if (entity && (event.event === "payment.captured" || event.event === "order.paid")) {
    const payment = await Payment.findOne({ razorpayOrderId: entity.order_id });
    if (payment && payment.status !== "verified") {
      payment.razorpayPaymentId = entity.id;
      payment.method = entity.method || "";
      await finalizePayment(payment);
    }
  }
  if (entity && ["payment.failed", "order.paid"].includes(event.event) && event.event === "payment.failed") {
    await Payment.updateOne({ razorpayOrderId: entity.order_id }, { $set: { status: "failed" } });
  }
  res.json({ ok: true });
});

router.get("/history", authRequired, async (req, res) => {
  const payments = await Payment.find({ user: req.user._id }).sort({ createdAt: -1 });
  const invoices = await Invoice.find({ user: req.user._id }).sort({ createdAt: -1 });
  res.json({ items: payments, invoices });
});

export const invoiceRouter = express.Router();

invoiceRouter.get("/:id", authRequired, async (req, res) => {
  const invoice = await Invoice.findById(req.params.id);
  if (!invoice) return res.status(404).json({ error: "Invoice not found" });
  if (String(invoice.user) !== String(req.user._id)) return res.status(403).json({ error: "Not authorized" });
  const payment = await Payment.findById(invoice.payment);
  const plan = await SubscriptionPlan.findOne({ key: payment.planKey });
  const user = await req.user.constructor.findById(invoice.user);
  const pdf = invoice.pdfPath && fs.existsSync(invoice.pdfPath)
    ? fs.readFileSync(invoice.pdfPath)
    : await generateInvoicePdf(invoice, user, payment, plan || { name: invoice.planName });
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="${invoice.invoiceNumber}.pdf"`);
  res.send(pdf);
});

export default router;
