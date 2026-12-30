// Writes .env.vercel, the settings to import on the host, from .env.local. Prints names only, never values.
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";

const TARGET = ".env.vercel";
const fail = (message) => {
  console.error(message);
  process.exit(1);
};
const read = (file) => (existsSync(file) ? parseEnv(readFileSync(file, "utf8")) : {});

const local = read(".env.local");
if (!local.MONGODB_URI) fail("MONGODB_URI is not set in .env.local.");
if (/127\.0\.0\.1|localhost/.test(local.MONGODB_URI)) fail("MONGODB_URI is a database on this computer, which the host cannot reach. Use your Atlas address.");
const missing = ["SMTP_HOST", "SMTP_USER", "SMTP_PASSWORD", "EMAIL_FROM"].filter((name) => !local[name]);
if (missing.length > 0) fail(`Fill in ${missing.join(", ")} in .env.local first, so that students can reset their passwords.`);

const settings = {
  MONGODB_URI: local.MONGODB_URI,
  // The live site gets a secret of its own. It is kept when this runs again, so nobody is signed out.
  BETTER_AUTH_SECRET: read(TARGET).BETTER_AUTH_SECRET || randomBytes(32).toString("hex"),
  SMTP_HOST: local.SMTP_HOST,
  SMTP_PORT: local.SMTP_PORT || "587",
  SMTP_USER: local.SMTP_USER,
  SMTP_PASSWORD: local.SMTP_PASSWORD,
  EMAIL_FROM: local.EMAIL_FROM,
};
writeFileSync(TARGET, Object.entries(settings).map(([name, value]) => `${name}=${JSON.stringify(value)}\n`).join(""), { mode: 0o600 });
console.log(`Wrote ${TARGET} with ${Object.keys(settings).join(", ")}.`);
console.log("Import it on the host for the Production environment only. Never commit it or send it to anyone.");
