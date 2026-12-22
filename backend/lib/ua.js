export function parseUserAgent(uaString = "") {
  const ua = String(uaString || "");
  const lower = ua.toLowerCase();

  let browser = "Unknown";
  let browserVersion = "";

  if (/edg\//i.test(ua) || /edge\//i.test(ua)) {
    browser = "Microsoft Edge";
    const m = ua.match(/(?:edg|edge)\/([\d.]+)/i);
    browserVersion = m ? m[1] : "";
  } else if (/opr\//i.test(ua) || /opera/i.test(ua)) {
    browser = "Opera";
    const m = ua.match(/opr\/([\d.]+)/i);
    browserVersion = m ? m[1] : "";
  } else if (/chrome\//i.test(ua) && !/chromium/i.test(lower)) {
    browser = "Google Chrome";
    const m = ua.match(/chrome\/([\d.]+)/i);
    browserVersion = m ? m[1] : "";
  } else if (/firefox\//i.test(ua)) {
    browser = "Firefox";
    const m = ua.match(/firefox\/([\d.]+)/i);
    browserVersion = m ? m[1] : "";
  } else if (/safari\//i.test(ua) && !/chrome\//i.test(ua)) {
    browser = "Safari";
    const m = ua.match(/version\/([\d.]+)/i);
    browserVersion = m ? m[1] : "";
  }

  let os = "Unknown";
  if (/windows/i.test(ua)) os = "Windows";
  else if (/iphone|ipad|ipod/i.test(ua)) os = "iOS";
  else if (/android/i.test(ua)) os = "Android";
  else if (/mac os x|macintosh/i.test(ua)) os = "macOS";
  else if (/linux/i.test(ua)) os = "Linux";

  let device = "Desktop/Laptop";
  if (/ipad|tablet/i.test(ua) || (/android/i.test(ua) && !/mobile/i.test(ua))) device = "Tablet";
  else if (/mobile|iphone|ipod|android/i.test(ua)) device = "Mobile";

  return { browser, browserVersion, os, device, userAgent: ua };
}

export function clientIp(req) {
  const xff = req.headers["x-forwarded-for"];
  if (xff) return String(xff).split(",")[0].trim();
  return req.ip || req.socket?.remoteAddress || "unknown";
}
