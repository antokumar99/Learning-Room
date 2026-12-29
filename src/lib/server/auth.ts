import "server-only";
import type { MongoClient } from "mongodb";
import { after } from "next/server";
import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { MAX_PASSWORD, MIN_PASSWORD } from "@/lib/auth-errors";
import { getClient, requireEnv, userKey, type UserDoc } from "./db";
import { getMailer } from "./email";
import { withinLimit } from "./rate-limit";

export const ADMIN_ROLE = "admin";
const HOUR_MS = 3_600_000;
const RESET_EMAILS_PER_HOUR = 3;

/** Let the response go out before `task` ends, but keep the server alive until it does. */
function inBackground(task: Promise<unknown>) {
  try {
    after(() => task);
  } catch {
    // Outside a Next.js request, as in tests, the task simply runs on.
  }
}

function createAuth(client: MongoClient) {
  const db = client.db();
  const baseURL = requireEnv("BETTER_AUTH_URL");
  const send = getMailer();

  const sendResetPassword = async ({ user, token }: { user: { id: string; email: string }; token: string }) => {
    if (!send) return;
    try {
      // Stops anyone from flooding a student's inbox, whatever address the requests come from.
      if (!(await withinLimit(db, `reset:${user.id}`, RESET_EMAILS_PER_HOUR, HOUR_MS))) return;
      const link = new URL("/reset-password", baseURL);
      link.hash = `token=${encodeURIComponent(token)}`;
      // The student's name is left out: anyone can sign up with any name, so it could carry a stranger's message.
      await send({
        to: user.email,
        subject: "Reset your CSE Learning Room password",
        text: [
          "Someone asked to reset the password for your CSE Learning Room account.",
          `To choose a new password, open this link within one hour:\n${link}`,
          "If this was not you, ignore this email. Your password has not changed.",
        ].join("\n\n"),
      });
    } catch (error) {
      console.error("A password reset email could not be sent. Check the SMTP settings.", error);
    }
  };

  return betterAuth({
    appName: "CSE Learning Room",
    baseURL,
    secret: requireEnv("BETTER_AUTH_SECRET"),
    // No `client` option: that would turn on transactions, which a standalone MongoDB does not support.
    database: mongodbAdapter(db),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: MIN_PASSWORD,
      maxPasswordLength: MAX_PASSWORD,
      // Left out when this server cannot send email, so the page says so instead of promising a link.
      ...(send ? { sendResetPassword } : {}),
      resetPasswordTokenExpiresIn: 3600,
      revokeSessionsOnPasswordReset: true,
      // Any other reset links this student asked for stop working too.
      onPasswordReset: async ({ user }) => {
        await db.collection("verification").deleteMany({ value: user.id });
      },
    },
    user: {
      // `input: false` means nobody can set these through sign-up or a profile update.
      additionalFields: {
        role: { type: "string", required: false, input: false },
        suspended: { type: "boolean", required: false, input: false },
      },
    },
    databaseHooks: {
      session: {
        create: {
          before: async (session) => {
            const user = await db.collection<UserDoc>("user").findOne({ _id: userKey(session.userId) });
            if (user?.suspended) throw new APIError("FORBIDDEN", { code: "ACCOUNT_SUSPENDED", message: "This account is suspended." });
          },
        },
      },
    },
    verification: { storeIdentifier: "hashed" },
    // Sending in the background also hides, by timing, whether an account exists.
    advanced: { backgroundTasks: { handler: inBackground } },
    rateLimit: {
      enabled: true,
      storage: "database",
      // Counted per IP address. High enough for a class signing in from one campus network.
      customRules: {
        // Asked on every page load, so a class on one network would reach the general limit.
        "/get-session": false,
        "/sign-in/email": { window: 60, max: 30 },
        "/sign-up/email": { window: 60, max: 30 },
        "/request-password-reset": { window: 60, max: 10 },
      },
    },
    telemetry: { enabled: false },
  });
}

let current: { client: MongoClient; auth: ReturnType<typeof createAuth> } | undefined;

/** Created on first use, so building the app does not need secrets or a database. */
export async function getAuth() {
  const client = await getClient();
  if (current?.client !== client) current = { client, auth: createAuth(client) };
  return current.auth;
}

export interface CurrentUser {
  id: string;
  name: string;
  email: string;
  isAdmin: boolean;
}

/** Who is signed in. Read from the database every time, so a removed role or a suspension applies at once. */
export async function getCurrentUser(headers: Headers): Promise<CurrentUser | null> {
  const session = await (await getAuth()).api.getSession({ headers });
  if (!session || session.user.suspended) return null;
  const { id, name, email, role } = session.user;
  return { id, name, email, isAdmin: role === ADMIN_ROLE };
}
