import twilio from "twilio";
import { config, isProduction } from "../config.js";

export const devSmsOutbox = [];

export async function sendSms(to, body) {
  if (config.twilioAccountSid && config.twilioAuthToken && config.twilioPhoneNumber) {
    const client = twilio(config.twilioAccountSid, config.twilioAuthToken);
    return client.messages.create({ body, from: config.twilioPhoneNumber, to });
  }
  if (isProduction) throw new Error("SMS provider is not configured");
  devSmsOutbox.push({ to, body, at: new Date().toISOString(), dev: true });
  console.log(`[DEV SMS TRANSPORT] To: ${to} | ${body}`);
  return { sid: `DEV-SMS-${devSmsOutbox.length}`, dev: true };
}

export async function sendOtpSms(to, code, purpose) {
  return sendSms(to, `Twiller X code: ${code}. Valid 10 min for ${purpose}.`);
}
