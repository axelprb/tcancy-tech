import nodemailer from "nodemailer";
import { config } from "../config";

const transport = config.smtp.host
  ? nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.port === 465,
      auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined,
    })
  : nodemailer.createTransport({ jsonTransport: true });

export type SentMail = { to: string; subject: string; text: string };

// Every email sent while there is no SMTP server; tests read this to check what was sent.
export const outbox: SentMail[] = [];

// Email is a side effect: if it fails, the request that triggered it has already succeeded, so we only log.
export async function sendMail(mail: SentMail): Promise<void> {
  try {
    await transport.sendMail({ from: config.mailFrom, ...mail });
    if (!config.smtp.host) outbox.push(mail);
  } catch (err) {
    console.error("Email failed", mail.to, mail.subject, err);
  }
}
