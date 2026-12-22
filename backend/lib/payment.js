import crypto from "crypto";
import Razorpay from "razorpay";
import { config, isTest, isProduction } from "../config.js";

let testGatewaySecret = isProduction ? null : "test_webhook_secret";
let testOrders = new Map();

export function configureTestGateway(secret = "test_webhook_secret") {
  testGatewaySecret = secret;
  testOrders = new Map();
}

export function signMockPayment(orderId, paymentId) {
  const secret = getGatewayMode() === "razorpay" ? config.razorpayKeySecret : testGatewaySecret;
  if (!secret || !orderId || !paymentId) return null;
  return crypto.createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex");
}

export function getGatewayMode() {
  if (isTest && testGatewaySecret) return "test-mock";
  if (config.razorpayKeyId && config.razorpayKeySecret) return "razorpay";
  if (!isProduction && testGatewaySecret) return "test-mock";
  return "unconfigured";
}

function razorpayClient() {
  return new Razorpay({ key_id: config.razorpayKeyId, key_secret: config.razorpayKeySecret });
}

export async function createOrder({ amountPaise, receipt, notes }) {
  const mode = getGatewayMode();
  if (mode === "razorpay") {
    return razorpayClient().orders.create({
      amount: amountPaise,
      currency: "INR",
      receipt,
      notes,
    });
  }
  if (mode === "test-mock") {
    const id = `order_test_${crypto.randomBytes(6).toString("hex")}`;
    testOrders.set(id, { id, amount: amountPaise, currency: "INR", receipt, notes });
    return { id, amount: amountPaise, currency: "INR", receipt, notes };
  }
  const err = new Error("Razorpay is not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.");
  err.status = 503;
  err.code = "PAYMENT_GATEWAY_NOT_CONFIGURED";
  throw err;
}

export function verifySignature(orderId, paymentId, signature) {
  const secret = getGatewayMode() === "test-mock" ? testGatewaySecret : config.razorpayKeySecret;
  if (!secret || !orderId || !paymentId || !signature) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(String(signature), "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function verifyWebhookSignature(rawBody, signature) {
  const secret = getGatewayMode() === "test-mock" ? testGatewaySecret : config.razorpayWebhookSecret;
  if (!secret || !signature) return false;
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(String(signature), "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
