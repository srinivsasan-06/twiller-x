import { Notification, NotificationPreference } from "../models/features.js";
import User from "../models/user.js";

const KEYWORDS = { cricket: /cricket/i, science: /science/i };

export function matchedKeyword(text = "") {
  for (const [key, regex] of Object.entries(KEYWORDS)) {
    if (regex.test(text)) return key;
  }
  return null;
}

export async function evaluateNewTweet(tweet, io) {
  const keyword = matchedKeyword(tweet.content || "");
  if (!keyword) return { notified: 0, keyword: null };

  const prefs = await NotificationPreference.find({
    browserNotifications: true,
    [`${keyword}Notifications`]: true,
  }).select("user deliveredKeys");

  const author = await User.findById(tweet.author).select("displayName username avatar");
  let count = 0;

  for (const pref of prefs) {
    if (String(pref.user) === String(tweet.author)) continue;
    const key = `${keyword}:${tweet._id}`;
    if (pref.deliveredKeys?.includes(key)) continue;
    const link = `/tweet/${tweet._id}`;
    const title = `${author?.displayName || "Someone"} posted about ${keyword}`;
    const body = tweet.content;

    const notification = await Notification.create({
      recipient: pref.user,
      actor: tweet.author,
      type: "tweet",
      tweet: tweet._id,
      title,
      body,
      link,
      deliveredChannels: ["in-app"],
    });

    pref.deliveredKeys = [...(pref.deliveredKeys || []), key].slice(-500);
    await pref.save();

    if (io) {
      io.to(`user:${pref.user}`).emit("notification:new", {
        ...notification.toObject(),
        keyword,
        authorName: author?.displayName,
        authorAvatar: author?.avatar,
        link,
      });
      io.to(`user:${pref.user}`).emit("browser:notify", {
        title: author?.displayName || "Twiller X",
        body: tweet.content,
        icon: author?.avatar || "/favicon.ico",
        link: `${process.env.APP_URL || "http://localhost:3000"}${link}`,
        keyword,
        notificationId: String(notification._id),
      });
    }
    count += 1;
  }
  return { notified: count, keyword };
}
