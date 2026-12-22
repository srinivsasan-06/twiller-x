import { DateTime } from "luxon";
import { config } from "../config.js";
import { now } from "./clock.js";

export function toIST(date = now()) {
  return DateTime.fromJSDate(new Date(date), { zone: config.timezone });
}

export function istHour(date = now()) {
  return toIST(date).hour;
}

export function istDateKey(date = now()) {
  return toIST(date).toFormat("yyyy-MM-dd");
}

export function istTimeString(date = now()) {
  return toIST(date).toFormat("hh:mm a");
}

export function nextWindowMessage(startHour, endHour) {
  const current = toIST();
  const todayStart = current.set({ hour: startHour, minute: 0, second: 0, millisecond: 0 });
  const next = current.hour < startHour ? todayStart : todayStart.plus({ days: 1 });
  return `Next available window: ${next.toFormat("ccc, dd LLL yyyy 'at' hh:mm a")} IST`;
}

export function isWithinWindow(startHour, endHour, date = now()) {
  const hour = istHour(date);
  return hour >= startHour && hour < endHour;
}

export function checkTimeWindow(name, startHour, endHour, date = now()) {
  const allowed = isWithinWindow(startHour, endHour, date);
  return {
    allowed,
    startHour,
    endHour,
    currentIST: toIST(date).toFormat("yyyy-MM-dd hh:mm a"),
    availability: allowed ? `Available ${String(startHour).padStart(2, "0")}:00–${String(endHour).padStart(2, "0")}:00 IST` : nextWindowMessage(startHour, endHour),
    name,
  };
}

export const windows = {
  payments: () => checkTimeWindow("payments", config.paymentWindowStart, config.paymentWindowEnd),
  mobileLogin: () => checkTimeWindow("mobileLogin", config.mobileLoginStart, config.mobileLoginEnd),
  audio: () => checkTimeWindow("audio", config.audioWindowStart, config.audioWindowEnd),
};

export function timeRestriction(feature) {
  const spec = {
    payments: { start: config.paymentWindowStart, end: config.paymentWindowEnd },
    mobileLogin: { start: config.mobileLoginStart, end: config.mobileLoginEnd },
    audio: { start: config.audioWindowStart, end: config.audioWindowEnd },
  }[feature];
  return (req, res, next) => {
    const result = checkTimeWindow(feature, spec.start, spec.end);
    req.timeWindow = result;
    if (!result.allowed) return res.status(403).json({ error: result.message || result.availability, timeWindow: result });
    next();
  };
}

export function getAvailability() {
  return {
    timezone: config.timezone,
    currentIST: toIST().toISO(),
    payments: { ...windows.payments(), message: "Payments are allowed only between 10:00 AM and 11:00 AM IST." },
    mobileLogin: { ...windows.mobileLogin(), message: "Mobile login is available only between 10:00 AM and 1:00 PM IST." },
    audio: { ...windows.audio(), message: "Audio tweets can be posted only between 2:00 PM and 7:00 PM IST." },
  };
}
