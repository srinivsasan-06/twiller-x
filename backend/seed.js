import fs from "fs";
import path from "path";
import bcrypt from "bcryptjs";
import User from "./models/user.js";
import Tweet from "./models/tweet.js";
import { Message, Follow } from "./models/social.js";
import { LoginHistory, UserSession } from "./models/sessions.js";
import { Subscription, SubscriptionPlan } from "./models/billing.js";
import { NotificationPreference, LanguagePreference, TweetUsageLimit } from "./models/features.js";
import { Subscription as SubscriptionModel } from "./models/billing.js";
import { ensurePlans } from "./routes/payments.js";
import { extractTagsAndMentions } from "./routes/tweets.js";
import { istDateKey } from "./lib/time.js";
import { now } from "./lib/clock.js";

function generateDemoWav(filePath, seconds = 2, freq = 440) {
  if (fs.existsSync(filePath)) return;
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const sampleRate = 8000;
  const numSamples = sampleRate * seconds;
  const buffer = Buffer.alloc(44 + numSamples * 2);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + numSamples * 2, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(numSamples * 2, 40);
  for (let i = 0; i < numSamples; i++) {
    const envelope = Math.min(1, i / 800, (numSamples - i) / 800);
    const sample = Math.sin((2 * Math.PI * freq * i) / sampleRate) * 0.2 * envelope;
    buffer.writeInt16LE(Math.round(sample * 32767), 44 + i * 2);
  }
  fs.writeFileSync(filePath, buffer);
}

const DEMO_USERS = [
  { username: "twiller_demo", displayName: "Aarav Sharma", email: "demo@twillerx.local", phone: "+919876543210", bio: "Demo account for Twiller X. Cricket, science and good design.", location: "Bengaluru, India", website: "https://twillerx.local", verified: true },
  { username: "cricket_desk", displayName: "Cricket Desk", email: "cricket@twillerx.local", phone: "+919876543211", bio: "Fictional cricket updates for demonstration.", location: "Mumbai", verified: true },
  { username: "science_daily", displayName: "Science Daily Demo", email: "science@twillerx.local", phone: "+919876543212", bio: "Fictional science notes for demonstration.", verified: true },
  { username: "ananya_dev", displayName: "Ananya Rao", email: "ananya@twillerx.local", bio: "Frontend engineer. Building clean interfaces." },
  { username: "rohan_codes", displayName: "Rohan Mehta", email: "rohan@twillerx.local", bio: "Backend, databases and distributed systems." },
  { username: "meera_design", displayName: "Meera Nair", email: "meera@twillerx.local", bio: "Product design & typography." },
  { username: "pitch_report", displayName: "Pitch Report", email: "pitch@twillerx.local", bio: "Matchday chatter (demo)." },
  { username: "astro_notes", displayName: "Astro Notes", email: "astro@twillerx.local", bio: "Space, telescopes and physics (demo)." },
  { username: "kabir_tech", displayName: "Kabir Khan", email: "kabir@twillerx.local", bio: "Open source enthusiast." },
  { username: "priya_writes", displayName: "Priya Iyer", email: "priya@twillerx.local", bio: "Writing about technology and culture." },
  { username: "dev_null", displayName: "Dev Null", email: "devnull@twillerx.local", bio: "Systems and security notes." },
  { username: "green_lab", displayName: "Green Lab", email: "green@twillerx.local", bio: "Climate science demos." },
  { username: "ravi_stats", displayName: "Ravi Statistics", email: "ravi@twillerx.local", bio: "Data visualisation and cricket numbers." },
  { username: "neha_product", displayName: "Neha Kapoor", email: "neha@twillerx.local", bio: "Product management." },
  { username: "sam_footer", displayName: "Sam Fernandes", email: "sam@twillerx.local", bio: "Photography and travel." },
];

const IMAGE_SAMPLES = [
  "https://images.pexels.com/photos/196645/pexels-photo-196645.jpeg?auto=compress&cs=tinysrgb&w=800",
  "https://images.pexels.com/photos/1618200/pexels-photo-1618200.jpeg?auto=compress&cs=tinysrgb&w=800",
  "https://images.pexels.com/photos/755206/pexels-photo-755206.jpeg?auto=compress&cs=tinysrgb&w=800",
];
const VIDEO_SAMPLE = "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4";

const TWEET_TEXTS = [
  "Just watched an incredible cricket finish in the demo feed. Last over, two wickets, pure drama! #Cricket #Demo",
  "A quick science note: light takes about 8 minutes and 20 seconds to travel from the Sun to Earth. #Science",
  "Shipping a cleaner three-column layout today. Thin borders, pure black, no noise. #Design",
  "Morning coffee and a long refactor. Sometimes deleting code is the best feature. #Development",
  "Cricket statistics are a wonderful excuse to practice data visualisation. #Cricket #Data",
  "The James Webb images never get old. Every observation is a reminder of how much there is left to learn. #Science",
  "New poll idea: which browser should we test OTP flows with first? #TwillerX",
  "Small UI detail: hover states should be felt, not noticed. #Design",
  "Who else is following the demo cricket series this weekend? #Cricket",
  "Science communication works best when it respects the audience's curiosity. #Science",
  "Database indexes are like good signage: you only notice them when they are missing. #Backend",
  "Captured this quiet street on the way to work. #Photography",
  "Reading about superconductors again. The gap between theory and application is fascinating. #Science",
  "A good API returns predictable errors, not surprises. #Development",
  "That catch at the boundary was unreal. Replaying it all morning. #Cricket",
  "Typography tip: consistent line-height does more for readability than any fancy font. #Design",
  "Storing timestamps in UTC and converting to Asia/Kolkata for business rules avoids so many bugs. #Backend",
  "Demo account note: all profiles and posts here are fictional sample data. #TwillerX",
  "Ocean currents move heat around the planet like a giant conveyor belt. #Science",
  "Nothing beats the sound of a bat on ball on a crisp evening. #Cricket",
  "Testing concurrent requests against a daily posting limit is a great way to find race conditions. #Development",
  "A short audio clip from the demo studio attached below. #Audio",
  "Field notes from the observatory: clear skies and steady seeing tonight. #Science",
  "The best dashboards get out of the way and show the content. #Design",
  "Cricket club practice starts at 6 AM tomorrow. Ready for the net session. #Cricket",
  "Surface tension lets water striders walk on ponds. Physics is everywhere. #Science",
  "Reminder to always verify payment signatures server-side. #Security",
  "Spent the afternoon tuning the audio waveform visualiser. #Audio",
  "Follow-back Friday for everyone building in public. #Community",
  "Code review checklist: validation, authorisation, idempotency, observability. #Backend",
  "Rain delayed the demo match, but the conversations kept going. #Cricket",
  "Curiosity is the most underrated engineering skill. #Science",
];

export async function seedDatabase({ ifEmpty = false } = {}) {
  if (ifEmpty && (await User.countDocuments()) > 0) return { seeded: false, reason: "Database already has users" };
  await ensurePlans();
  const passwordHash = await bcrypt.hash("Demo@1234", 10);
  const uploadDir = path.resolve(process.cwd(), "uploads", "audio");
  generateDemoWav(path.join(uploadDir, "demo-cricket.wav"), 2, 330);
  generateDemoWav(path.join(uploadDir, "demo-science.wav"), 2, 523);

  const users = [];
  for (const u of DEMO_USERS) {
    const avatar = `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(u.displayName)}`;
    const doc = await User.findOneAndUpdate(
      { email: u.email },
      { $set: { ...u, passwordHash, avatar, joinedDate: now(), language: "en" } },
      { upsert: true, new: true }
    );
    users.push(doc);
    await SubscriptionModel.findOneAndUpdate({ user: doc._id }, { $setOnInsert: { user: doc._id, planKey: u.username === "twiller_demo" ? "silver" : "free", status: "active" } }, { upsert: true });
    await NotificationPreference.findOneAndUpdate({ user: doc._id }, { $setOnInsert: { user: doc._id } }, { upsert: true });
    await LanguagePreference.findOneAndUpdate({ user: doc._id }, { $setOnInsert: { user: doc._id, language: "en" } }, { upsert: true });
  }

  if (await Tweet.countDocuments() === 0) {
    const base = now().getTime();
    for (let i = 0; i < TWEET_TEXTS.length; i++) {
      const author = users[i % users.length];
      const { hashtags, mentions } = extractTagsAndMentions(TWEET_TEXTS[i]);
      const extras = {};
      if (i % 9 === 2) extras.image = IMAGE_SAMPLES[(i / 9) % IMAGE_SAMPLES.length | 0];
      if (i % 13 === 4) extras.video = VIDEO_SAMPLE;
      if (i % 11 === 5) {
        extras.audio = i % 2 === 0 ? "/uploads/audio/demo-cricket.wav" : "/uploads/audio/demo-science.wav";
        extras.audioDuration = 2;
        extras.audioCaption = "Demo audio clip (generated locally)";
        extras.media = [{ kind: "audio", url: extras.audio, mimeType: "audio/wav", duration: 2, caption: extras.audioCaption }];
      }
      await Tweet.create({
        author: author._id,
        content: TWEET_TEXTS[i],
        hashtags,
        mentions,
        likesCount: (i * 17) % 240,
        repostsCount: (i * 7) % 60,
        repliesCount: (i * 3) % 30,
        viewsCount: (i * 131) % 5000,
        timestamp: new Date(base - i * 3600 * 1000),
        ...extras,
      });
    }
  }

  const demo = users[0];
  for (let i = 1; i < Math.min(6, users.length); i++) {
    await Follow.findOneAndUpdate({ follower: demo._id, following: users[i]._id }, { $setOnInsert: { follower: demo._id, following: users[i]._id } }, { upsert: true });
  }
  if (await Message.countDocuments() === 0) {
    const cid = [String(demo._id), String(users[1]._id)].sort().join(":");
    await Message.create({ sender: demo._id, recipient: users[1]._id, conversationId: cid, text: "Hey! Ready for the demo cricket thread?" });
    await Message.create({ sender: users[1]._id, recipient: demo._id, conversationId: cid, text: "Always. I'll post the scorecard shortly." });
  }

  if (await LoginHistory.countDocuments() === 0) {
    const sessions = [
      { browser: "Google Chrome", browserVersion: "130.0", os: "Windows", device: "Desktop/Laptop", ip: "127.0.0.1", authMethod: "password + email OTP" },
      { browser: "Microsoft Edge", browserVersion: "130.0", os: "Windows", device: "Desktop/Laptop", ip: "127.0.0.1", authMethod: "password (Microsoft Edge, no email OTP)" },
      { browser: "Safari", browserVersion: "18.0", os: "iOS", device: "Mobile", ip: "127.0.0.1", authMethod: "password + email OTP" },
    ];
    for (let i = 0; i < sessions.length; i++) {
      const sid = `demo-session-${i}`;
      await LoginHistory.create({ user: demo._id, ...sessions[i], loginAt: new Date(now().getTime() - i * 7200 * 1000), sessionId: sid });
    }
  }

  await TweetUsageLimit.findOneAndUpdate({ user: demo._id, istDate: istDateKey() }, { $setOnInsert: { user: demo._id, istDate: istDateKey(), count: 0, limit: 5, planKey: "silver" } }, { upsert: true });

  return { seeded: true, users: users.length, tweets: await Tweet.countDocuments() };
}

if (process.argv[1] && path.resolve(process.argv[1]).endsWith("seed.js")) {
  const { connectDatabase, disconnectDatabase } = await import("./lib/db.js");
  await connectDatabase();
  const result = await seedDatabase();
  console.log("Seed result:", result);
  await disconnectDatabase();
}
