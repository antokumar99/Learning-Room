import "server-only";
import nodemailer from "nodemailer";
import { requireEnv } from "./db";

interface Email {
  to: string;
  subject: string;
  text: string;
}

const isLocal = (host: string) => host === "localhost" || host === "127.0.0.1";

async function sendBySmtp({ to, subject, text }: Email) {
  const host = requireEnv("SMTP_HOST");
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER;
  const transport = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    // Never send credentials or reset links unencrypted, except to a mail server on this computer.
    requireTLS: port !== 465 && !isLocal(host),
    ...(user ? { auth: { user, pass: requireEnv("SMTP_PASSWORD") } } : {}),
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
  await transport.sendMail({ from: requireEnv("EMAIL_FROM"), to, subject, text });
}

async function printToTerminal({ to, subject, text }: Email) {
  console.log(`\n--- Email not sent: SMTP_HOST is not set ---\nTo: ${to}\nSubject: ${subject}\n\n${text}\n---\n`);
}

/** How this server sends email, or null when it cannot. Development prints emails instead. */
export function getMailer(): ((email: Email) => Promise<void>) | null {
  if (process.env.SMTP_HOST) return sendBySmtp;
  return process.env.NODE_ENV === "development" ? printToTerminal : null;
}
