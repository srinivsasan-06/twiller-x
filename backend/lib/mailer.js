import nodemailer from "nodemailer";
import { config, isProduction } from "../config.js";

export const devOutbox = [];

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;
  if (config.smtpHost && config.smtpUser) {
    transporter = nodemailer.createTransport({
      host: config.smtpHost,
      port: config.smtpPort,
      secure: config.smtpPort === 465,
      auth: { user: config.smtpUser, pass: config.smtpPass },
    });
  } else if (!isProduction) {
    transporter = nodemailer.createTransport({ jsonTransport: true });
  } else {
    throw new Error("SMTP is not configured");
  }
  return transporter;
}

export async function sendEmail({ to, subject, text, html, attachments }) {
  const mail = { from: config.emailFrom, to, subject, text, html, attachments };
  const result = await getTransporter().sendMail(mail);
  if (!config.smtpHost) {
    devOutbox.push({ ...mail, at: new Date().toISOString(), dev: true, messageId: result.messageId });
    console.log(`[DEV MAIL TRANSPORT] To: ${to} | Subject: ${subject}`);
  }
  return result;
}

export async function sendOtpEmail(to, code, purpose) {
  const subject = `Twiller X verification code (${purpose})`;
  const text = `Your Twiller X verification code is ${code}. It expires in 10 minutes and can be used once for: ${purpose}.`;
  return sendEmail({ to, subject, text, html: `<p>Your Twiller X verification code is <strong>${code}</strong>.</p><p>Expires in 10 minutes. Purpose: ${purpose}.</p>` });
}
