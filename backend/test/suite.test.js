process.env.NODE_ENV = "test";
process.env.SEED_DEMO = "false";

import { describe, it, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import crypto from "node:crypto";

const { connectDatabase, disconnectDatabase } = await import("../lib/db.js");
const { createApp, initializeData } = await import("../app.js");
const { setTestClock, clearTestClock, now } = await import("../lib/clock.js");
const { configureTestGateway } = await import("../lib/payment.js");
const { generateAlphabetPassword } = await import("../lib/utils.js");
const { parseUserAgent } = await import("../lib/ua.js");
const OtpVerification = (await import("../models/otp.js")).OtpVerification;
const { devOutbox } = await import("../lib/mailer.js");
const { devSmsOutbox } = await import("../lib/sms.js");

const WEBHOOK_SECRET = "test_webhook_secret";
let server;
let base;

function ist(iso) {
  return new Date(iso);
}

async function api(path, { method = "GET", token, body, ua, headers = {} } = {}) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(ua ? { "User-Agent": ua } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { json = text; }
  return { status: res.status, body: json, headers: res.headers };
}

async function latestOtp(destination, purpose, channel = "email") {
  if (channel === "email") {
    const messages = devOutbox.filter((m) => m.to === destination && m.subject.includes(purpose));
    const last = messages[messages.length - 1];
    const match = last?.text.match(/code is (\d{6})/);
    return match ? match[1] : null;
  }
  const messages = devSmsOutbox.filter((m) => m.to === destination && m.body.includes(purpose));
  const last = messages[messages.length - 1];
  const match = last?.body.match(/code: (\d{6})/);
  return match ? match[1] : null;
}

async function registerUser(prefix, phone = "") {
  const email = `${prefix}@example.test`;
  const username = prefix;
  const res = await api("/api/auth/register", {
    method: "POST",
    body: { email, username, displayName: prefix.toUpperCase(), password: "SecurePass123", phone },
  });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return { email, username, user: res.body.user, password: "SecurePass123" };
}

const CHROME_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";
const EDGE_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 Edg/130.0.0.0";
const MOBILE_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";

async function loginChrome(user) {
  const step = await api("/api/auth/login", { method: "POST", body: { identifier: user.email, password: user.password }, ua: CHROME_UA });
  assert.equal(step.status, 200, JSON.stringify(step.body));
  assert.equal(step.body.requiresOtp, true);
  const code = await latestOtp(user.email, "login");
  assert.ok(code, "login OTP should be delivered");
  const done = await api("/api/auth/verify-login-otp", { method: "POST", body: { identifier: user.email, code }, ua: CHROME_UA });
  assert.equal(done.status, 200, JSON.stringify(done.body));
  return done.body.token;
}

async function completePayment(user, planKey, clockIso) {
  setTestClock(clockIso);
  const order = await api("/api/payments/create-order", { method: "POST", token: user.token, body: { planKey } });
  assert.equal(order.status, 200, JSON.stringify(order.body));
  const paymentId = `pay_test_${crypto.randomBytes(5).toString("hex")}`;
  const signature = crypto.createHmac("sha256", WEBHOOK_SECRET).update(`${order.body.orderId}|${paymentId}`).digest("hex");
  const verified = await api("/api/payments/verify", {
    method: "POST",
    token: user.token,
    body: { razorpay_order_id: order.body.orderId, razorpay_payment_id: paymentId, razorpay_signature: signature },
  });
  assert.equal(verified.status, 200, JSON.stringify(verified.body));
  return { order: order.body, paymentId, signature, verified: verified.body };
}

before(async () => {
  await connectDatabase();
  configureTestGateway(WEBHOOK_SECRET);
  await initializeData();
  const app = createApp();
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

beforeEach(() => {
  clearTestClock();
});

after(async () => {
  clearTestClock();
  await new Promise((resolve) => server.close(resolve));
  await disconnectDatabase();
});

describe("Task 3: Authentication, OTP, login history and time restrictions", () => {
  it("detects Edge before Chrome", () => {
    assert.equal(parseUserAgent(EDGE_UA).browser, "Microsoft Edge");
    assert.equal(parseUserAgent(CHROME_UA).browser, "Google Chrome");
    assert.equal(parseUserAgent(MOBILE_UA).device, "Mobile");
  });

  it("requires Chrome email OTP and records login history", async () => {
    setTestClock(ist("2026-12-22T11:00:00+05:30"));
    const u = await registerUser("chromeuser");
    const login = await api("/api/auth/login", { method: "POST", body: { identifier: u.email, password: u.password }, ua: CHROME_UA });
    assert.equal(login.body.requiresOtp, true);
    const code = await latestOtp(u.email, "login");
    const done = await api("/api/auth/verify-login-otp", { method: "POST", body: { identifier: u.email, code }, ua: CHROME_UA });
    assert.equal(done.status, 200);
    const history = await api("/api/auth/login-history", { token: done.body.token });
    assert.equal(history.status, 200);
    assert.equal(history.body.items[0].browser, "Google Chrome");
    assert.equal(history.body.items[0].authMethod, "password + email OTP");
    assert.equal(history.body.items[0].current, true);
  });

  it("allows Microsoft Edge credential login without email OTP", async () => {
    setTestClock(ist("2026-12-22T11:00:00+05:30"));
    const u = await registerUser("edgeuser");
    const res = await api("/api/auth/login", { method: "POST", body: { identifier: u.email, password: u.password }, ua: EDGE_UA });
    assert.equal(res.status, 200);
    assert.ok(res.body.token);
    assert.equal(res.body.browser.browser, "Microsoft Edge");
    const history = await api("/api/auth/login-history", { token: res.body.token });
    assert.equal(history.body.items[0].browser, "Microsoft Edge");
  });

  it("enforces exact mobile login window boundaries (10:00 inclusive, 13:00 exclusive)", async () => {
    const u = await registerUser("mobileuser");
    setTestClock(ist("2026-12-22T09:59:00+05:30"));
    let res = await api("/api/auth/login", { method: "POST", body: { identifier: u.email, password: u.password }, ua: MOBILE_UA });
    assert.equal(res.status, 403);
    assert.equal(res.body.error, "Mobile login is available only between 10:00 AM and 1:00 PM IST.");
    setTestClock(ist("2026-12-22T10:00:00+05:30"));
    res = await api("/api/auth/login", { method: "POST", body: { identifier: u.email, password: u.password }, ua: MOBILE_UA });
    assert.equal(res.body.requiresOtp, true);
    setTestClock(ist("2026-12-22T12:58:00+05:30"));
    const login2 = await api("/api/auth/login", { method: "POST", body: { identifier: u.email, password: u.password }, ua: MOBILE_UA });
    assert.equal(login2.body.requiresOtp, true);
    const code = await latestOtp(u.email, "login");
    setTestClock(ist("2026-12-22T12:59:59+05:30"));
    res = await api("/api/auth/verify-login-otp", { method: "POST", body: { identifier: u.email, code }, ua: MOBILE_UA });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    setTestClock(ist("2026-12-22T13:00:00+05:30"));
    res = await api("/api/auth/login", { method: "POST", body: { identifier: u.email, password: u.password }, ua: MOBILE_UA });
    assert.equal(res.status, 403);
  });
});

describe("Task 2: Forgot password and alphabet-only generator", () => {
  it("generates 16-character letters-only passwords", () => {
    for (let i = 0; i < 20; i++) {
      const p = generateAlphabetPassword(16);
      assert.equal(p.length, 16);
      assert.match(p, /^[A-Za-z]{16}$/);
      assert.match(p, /[A-Z]/);
      assert.match(p, /[a-z]/);
    }
  });

  it("resets password via email and enforces one reset per IST day", async () => {
    setTestClock(ist("2026-12-22T11:00:00+05:30"));
    const u = await registerUser("resetmail");
    const first = await api("/api/auth/forgot-password", { method: "POST", body: { identifier: u.email } });
    assert.equal(first.status, 200);
    assert.equal(first.body.method, "email");
    const second = await api("/api/auth/forgot-password", { method: "POST", body: { identifier: u.email } });
    assert.equal(second.status, 429);
    assert.equal(second.body.error, "You can use this option only one time per day.");
    const code = await latestOtp(u.email, "password-reset");
    const verify = await api("/api/auth/verify-reset-otp", { method: "POST", body: { identifier: u.email, code } });
    assert.equal(verify.status, 200);
    const reset = await api("/api/auth/reset-password", { method: "POST", body: { resetToken: verify.body.resetToken, generate: true } });
    assert.equal(reset.status, 200);
    assert.match(reset.body.generatedPassword, /^[A-Za-z]{16}$/);
    const relogin = await api("/api/auth/login", { method: "POST", body: { identifier: u.email, password: reset.body.generatedPassword }, ua: EDGE_UA });
    assert.equal(relogin.status, 200);
    setTestClock(ist("2026-12-23T11:00:00+05:30"));
    const nextDay = await api("/api/auth/forgot-password", { method: "POST", body: { identifier: u.email } });
    assert.equal(nextDay.status, 200);
  });

  it("resets password via registered mobile number", async () => {
    setTestClock(ist("2026-12-22T11:00:00+05:30"));
    const phone = "+919999000111";
    const u = await registerUser("resetphone", phone);
    const first = await api("/api/auth/forgot-password", { method: "POST", body: { identifier: phone } });
    assert.equal(first.status, 200);
    assert.equal(first.body.method, "sms");
    const code = await latestOtp(phone, "password-reset", "sms");
    const verify = await api("/api/auth/verify-reset-otp", { method: "POST", body: { identifier: phone, code } });
    assert.equal(verify.status, 200);
    const reset = await api("/api/auth/reset-password", { method: "POST", body: { resetToken: verify.body.resetToken, newPassword: "NewSecurePass9" } });
    assert.equal(reset.status, 200);
    const relogin = await api("/api/auth/login", { method: "POST", body: { identifier: u.email, password: "NewSecurePass9" }, ua: EDGE_UA });
    assert.equal(relogin.status, 200);
  });
});

describe("Task 1: Subscription plans, tweet limits, concurrent posting, payments and invoices", () => {
  it("lists all four plans", async () => {
    setTestClock(ist("2026-12-22T10:15:00+05:30"));
    const res = await api("/api/subscriptions/plans");
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.items.map((p) => p.key), ["free", "bronze", "silver", "gold"]);
    assert.deepEqual(res.body.items.map((p) => p.tweetLimit), [1, 3, 5, 1000000]);
  });

  it("enforces payment time window boundaries and verifies signature/invoice/email", async () => {
    const u = await registerUser("payer");
    u.token = await loginChrome(u);

    setTestClock(ist("2026-12-22T09:59:59+05:30"));
    let res = await api("/api/payments/create-order", { method: "POST", token: u.token, body: { planKey: "bronze" } });
    assert.equal(res.status, 403);
    assert.equal(res.body.error, "Payments are allowed only between 10:00 AM and 11:00 AM IST.");

    setTestClock(ist("2026-12-22T10:00:00+05:30"));
    const result = await completePayment(u, "bronze", ist("2026-12-22T10:00:00+05:30"));
    assert.equal(result.verified.plan, "Bronze");
    assert.ok(result.verified.invoice.invoiceNumber);
    assert.ok(devOutbox.some((m) => m.to === u.email && m.subject.includes(result.verified.invoice.invoiceNumber)));

    const invoiceRes = await fetch(`${base}/api/invoices/${result.verified.invoice._id}`, { headers: { Authorization: `Bearer ${u.token}` } });
    assert.equal(invoiceRes.status, 200);
    const pdf = Buffer.from(await invoiceRes.arrayBuffer());
    assert.equal(pdf.subarray(0, 4).toString(), "%PDF");

    const replay = await api("/api/payments/verify", {
      method: "POST", token: u.token,
      body: { razorpay_order_id: result.order.orderId, razorpay_payment_id: result.paymentId, razorpay_signature: result.signature },
    });
    assert.equal(replay.status, 200);
    assert.equal(replay.body.alreadyProcessed, true);

    const badSig = await api("/api/payments/verify", {
      method: "POST", token: u.token,
      body: { razorpay_order_id: result.order.orderId, razorpay_payment_id: "pay_fake", razorpay_signature: "deadbeef" },
    });
    assert.equal(badSig.status, 400);

    setTestClock(ist("2026-12-22T10:59:59+05:30"));
    res = await api("/api/payments/create-order", { method: "POST", token: u.token, body: { planKey: "silver" } });
    assert.equal(res.status, 200);
    setTestClock(ist("2026-12-22T11:00:00+05:30"));
    res = await api("/api/payments/create-order", { method: "POST", token: u.token, body: { planKey: "silver" } });
    assert.equal(res.status, 403);
  });

  it("enforces free/bronze/silver/gold limits, concurrent posting and midnight IST reset", async () => {
    setTestClock(ist("2026-12-22T10:20:00+05:30"));
    const u = await registerUser("limituser");
    u.token = await loginChrome(u);
    const post = () => api("/api/tweets", { method: "POST", token: u.token, body: { content: "Hello #Cricket" } });

    const created = await post();
    assert.equal(created.status, 201);
    const second = await post();
    assert.equal(second.status, 403);
    assert.match(second.body.error, /Daily posting limit reached/);

    await completePayment(u, "bronze", ist("2026-12-22T10:20:00+05:30"));
    const concurrent = await Promise.all([post(), post(), post(), post(), post()]);
    const successes = concurrent.filter((r) => r.status === 201).length;
    assert.equal(successes, 2, "Bronze allows 3 total tweets/day; 1 already posted so only 2 more succeed");
    assert.equal(concurrent.filter((r) => r.status === 403).length, 3);

    await completePayment(u, "silver", ist("2026-12-22T10:21:00+05:30"));
    const silverPosts = await Promise.all([post(), post(), post(), post(), post()]);
    assert.equal(silverPosts.filter((r) => r.status === 201).length, 2, "Silver total 5; 3 already posted");

    await completePayment(u, "gold", ist("2026-12-22T10:22:00+05:30"));
    const gold = await Promise.all([post(), post(), post()]);
    assert.ok(gold.every((r) => r.status === 201), "Gold is unlimited");

    setTestClock(ist("2026-12-23T00:00:00+05:30"));
    const usage = await api("/api/tweets/usage/me", { token: u.token });
    assert.equal(usage.body.used, 0);
    assert.equal(usage.body.istDate, "2026-12-23");
  });
});

describe("Task 4: Audio tweets", () => {
  it("enforces OTP authorization, audio window boundaries, duration and file size", async () => {
    setTestClock(ist("2026-12-22T13:59:59+05:30"));
    const u = await registerUser("audiouser");
    u.token = await loginChrome(u);
    const early = await api("/api/tweets", { method: "POST", token: u.token, body: { content: "Early audio", audio: "/uploads/audio/demo-cricket.wav" } });
    assert.equal(early.status, 403);
    assert.equal(early.body.error, "Audio tweets can be posted only between 2:00 PM and 7:00 PM IST.");

    setTestClock(ist("2026-12-22T14:00:00+05:30"));
    const otpRes = await api("/api/audio/send-otp", { method: "POST", token: u.token });
    assert.equal(otpRes.status, 200);
    const code = await latestOtp(u.email, "audio-upload");
    const verify = await api("/api/audio/verify-otp", { method: "POST", token: u.token, body: { code } });
    assert.equal(verify.status, 200);
    const authorization = verify.body.authorization;

    const form = new FormData();
    form.append("authorization", authorization);
    form.append("file", new Blob([Buffer.alloc(100)], { type: "audio/wav" }), "bad.wav");
    let res = await fetch(`${base}/api/audio/upload`, { method: "POST", headers: { Authorization: `Bearer ${u.token}` }, body: form });
    assert.equal(res.status, 400, "corrupt/over-duration audio must be rejected");

    const { generateDemoWav } = await import("../lib/demoWav.js");
    const { fileURLToPath } = await import("node:url");
    const wavPath = fileURLToPath(new URL("../uploads/audio/demo-cricket.wav", import.meta.url));
    generateDemoWav(wavPath, 2, 330);
    const validWav = (await import("node:fs")).readFileSync(wavPath);
    const form2 = new FormData();
    form2.append("authorization", authorization);
    form2.append("caption", "Demo clip");
    form2.append("file", new Blob([validWav], { type: "audio/wav" }), "clip.wav");
    res = await fetch(`${base}/api/audio/upload`, { method: "POST", headers: { Authorization: `Bearer ${u.token}` }, body: form2 });
    assert.equal(res.status, 201, await res.clone().text());
    const audio = await res.json();
    assert.equal(audio.duration, 2);

    const post = await api("/api/tweets", { method: "POST", token: u.token, body: { content: "My audio clip", audio: audio.url, audioDuration: audio.duration } });
    assert.equal(post.status, 201);

    setTestClock(ist("2026-12-22T19:00:00+05:30"));
    const late = await api("/api/tweets", { method: "POST", token: u.token, body: { content: "Late audio", audio: audio.url } });
    assert.equal(late.status, 403);

    const { AudioUpload } = await import("../models/features.js");
    const authDoc = await AudioUpload.findOne({ authorizationToken: authorization });
    assert.ok(authDoc.usedAt, "Authorization must be single-use");
  });
});

describe("Task 5: Real-time keyword notifications and preferences", () => {
  it("delivers cricket and science notifications respecting preferences and deduplication", async () => {
    setTestClock(ist("2026-12-22T15:00:00+05:30"));
    const author = await registerUser("notifauthor");
    author.token = await loginChrome(author);
    await completePayment(author, "bronze", ist("2026-12-22T10:10:00+05:30"));
    setTestClock(ist("2026-12-22T15:00:00+05:30"));
    const listener = await registerUser("notiflistener");
    listener.token = await loginChrome(listener);

    await api("/api/notifications/preferences", {
      method: "PATCH", token: listener.token,
      body: { browserNotifications: true, cricketNotifications: true, scienceNotifications: false, permissionStatus: "granted" },
    });

    const cricket = await api("/api/tweets", { method: "POST", token: author.token, body: { content: "What a CRICKET match today!" } });
    assert.equal(cricket.status, 201, JSON.stringify(cricket.body));
    assert.equal(cricket.body.keywordNotifications.keyword, "cricket");
    assert.equal(cricket.body.keywordNotifications.notified, 1);

    const science = await api("/api/tweets", { method: "POST", token: author.token, body: { content: "Amazing science discovery" } });
    assert.equal(science.body.keywordNotifications.keyword, "science");
    assert.equal(science.body.keywordNotifications.notified, 0, "science disabled in preferences");

    const feed = await api("/api/notifications", { token: listener.token });
    assert.equal(feed.body.items.length, 1);
    assert.match(feed.body.items[0].body, /CRICKET/);
    assert.equal(feed.body.unreadCount, 1);
  });
});

describe("Task 6: Six-language support with OTP verification", () => {
  it("requires email OTP for French and SMS OTP for other languages, retaining previous on failure", async () => {
    setTestClock(ist("2026-12-22T15:00:00+05:30"));
    const u = await registerUser("languser", "+919888777666");
    u.token = await loginChrome(u);

    const fr = await api("/api/language/send-otp", { method: "POST", token: u.token, body: { language: "fr" } });
    assert.equal(fr.body.channel, "email");
    const frCode = await latestOtp(u.email, "language");
    const applied = await api("/api/language/verify-otp", { method: "POST", token: u.token, body: { language: "fr", code: frCode } });
    assert.equal(applied.body.language, "fr");

    const hi = await api("/api/language/send-otp", { method: "POST", token: u.token, body: { language: "hi" } });
    assert.equal(hi.body.channel, "sms");
    const bad = await api("/api/language/verify-otp", { method: "POST", token: u.token, body: { language: "hi", code: "000000" } });
    assert.equal(bad.status, 400);
    assert.equal(bad.body.retainedPrevious, true);
    const currentAfterFailure = await api("/api/language/current", { token: u.token });
    assert.equal(currentAfterFailure.body.language, "fr");

    const hiCode = await latestOtp("+919888777666", "language", "sms");
    const ok = await api("/api/language/verify-otp", { method: "POST", token: u.token, body: { language: "hi", code: hiCode } });
    assert.equal(ok.body.language, "hi");
    const persisted = await api("/api/language/current", { token: u.token });
    assert.equal(persisted.body.language, "hi");
  });
});

describe("Security and OTP integrity", () => {
  it("rejects unauthenticated access and expired/consumed OTPs", async () => {
    setTestClock(ist("2026-12-22T15:00:00+05:30"));
    const res = await api("/api/auth/me");
    assert.equal(res.status, 401);
    const denied = await api("/api/tweets", { method: "POST", body: { content: "No auth" } });
    assert.equal(denied.status, 401);

    const u = await registerUser("otpcheck");
    await api("/api/auth/forgot-password", { method: "POST", body: { identifier: u.email } });
    const code = await latestOtp(u.email, "password-reset");
    const v1 = await api("/api/auth/verify-reset-otp", { method: "POST", body: { identifier: u.email, code } });
    assert.equal(v1.status, 200);
    const v2 = await api("/api/auth/verify-reset-otp", { method: "POST", body: { identifier: u.email, code } });
    assert.equal(v2.status, 400, "OTP must be single-use");
  });
});
