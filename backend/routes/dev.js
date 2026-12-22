import express from "express";
import crypto from "crypto";
import { isProduction } from "../config.js";
import { devOutbox } from "../lib/mailer.js";
import { devSmsOutbox } from "../lib/sms.js";
import { authRequired } from "../lib/auth.js";
import { signMockPayment, getGatewayMode } from "../lib/payment.js";
import { Payment } from "../models/billing.js";

const router = express.Router();

router.get("/outbox", (req, res) => {
  if (isProduction) return res.status(404).json({ error: "Not found" });
  res.json({
    dev: true,
    warning: "DEVELOPMENT TEST TRANSPORT ONLY. Messages are stored locally and are not delivered to real inboxes or phones.",
    emails: devOutbox.slice(-50),
    sms: devSmsOutbox.slice(-50),
  });
});

router.post("/mock-payment", authRequired, async (req, res) => {
  if (isProduction) return res.status(404).json({ error: "Not found" });
  if (getGatewayMode() === "razorpay") {
    return res.status(400).json({ error: "Real Razorpay keys are configured; use the checkout instead." });
  }
  const { orderId } = req.body || {};
  if (!orderId) return res.status(400).json({ error: "orderId is required" });
  const payment = await Payment.findOne({ razorpayOrderId: orderId });
  if (!payment) return res.status(404).json({ error: "Order not found" });
  const razorpayPaymentId = `pay_test_${crypto.randomBytes(6).toString("hex")}`;
  const razorpaySignature = signMockPayment(orderId, razorpayPaymentId);
  if (!razorpaySignature) return res.status(400).json({ error: "Test gateway is not active" });
  res.json({
    dev: true,
    warning: "DEVELOPMENT TEST PAYMENT ONLY — no real money moves. Signature is HMAC-verified by the real /verify route.",
    razorpay_order_id: orderId,
    razorpay_payment_id: razorpayPaymentId,
    razorpay_signature: razorpaySignature,
  });
});

export default router;
