import type { MongoMemoryServer } from "mongodb-memory-server-core";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as authGet, POST as authPost } from "@/app/api/auth/[...all]/route";
import { GET, POST } from "@/app/api/progress/route";
import { generateTraceQuestion } from "@/modules/dsa/sorting/generate-question";
import type { Progress } from "@/lib/progress";
import { createServer } from "node:net";
import { startMongo } from "../../../scripts/mongo.mjs";
import { closeDb, getDb } from "./db";
import { openMailbox } from "../../test/mailbox";
import { saveSync } from "./progress-repo";
import { withinLimit } from "./rate-limit";

const BASE = "http://localhost:3000";
const at = "2026-01-01T00:00:00.000Z";
let mongo: MongoMemoryServer;
let mailbox: Awaited<ReturnType<typeof openMailbox>>;

beforeAll(async () => {
  [mongo, mailbox] = await Promise.all([startMongo(), openMailbox(2527)]);
  vi.stubEnv("SMTP_HOST", "127.0.0.1");
  vi.stubEnv("SMTP_PORT", "2527");
  vi.stubEnv("EMAIL_FROM", "test@example.com");
  vi.stubEnv("MONGODB_URI", mongo.getUri("test"));
  vi.stubEnv("BETTER_AUTH_URL", BASE);
  vi.stubEnv("BETTER_AUTH_SECRET", "only-for-tests-only-for-tests-only-for-tests");
}, 60_000);

afterAll(async () => {
  await closeDb();
  await Promise.all([mongo?.stop(), mailbox?.close()]);
});

const auth = (path: string, body: unknown, cookie = "") =>
  authPost(
    new Request(`${BASE}/api/auth/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE, Cookie: cookie },
      body: JSON.stringify(body),
    }),
  );
const cookieOf = (r: Response) => r.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");

let count = 0;
async function newStudent() {
  const email = `student${++count}@example.com`;
  const response = await auth("sign-up/email", { name: "Test", email, password: "correct horse" });
  expect(response.status).toBe(200);
  const { user } = (await response.json()) as { user: { id: string } };
  return { email, id: user.id, cookie: cookieOf(response) };
}

const get = async (cookie: string) =>
  (await GET(new Request(`${BASE}/api/progress`, { headers: { Cookie: cookie } }))).json() as Promise<Progress>;
const post = (cookie: string, body: unknown, headers: Record<string, string> = {}) =>
  POST(
    new Request(`${BASE}/api/progress`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie, ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
const attempt = (questionId: string, submitted: string, extra = {}) => ({
  id: crypto.randomUUID(), questionId, submitted, hintsUsed: 0, at, ...extra,
});
const upload = (attempts: unknown[], extra = {}) => ({ read: {}, explored: {}, attempts, ...extra });

describe("accounts", () => {
  it("never stores the password itself", async () => {
    const { id } = await newStudent();
    const db = await getDb();
    const everything = JSON.stringify([await db.collection("user").find().toArray(), await db.collection("account").find().toArray()]);
    expect(everything).toContain(id);
    expect(everything).not.toContain("correct horse");
  });

  it("rejects wrong, short and malformed credentials", async () => {
    const { email } = await newStudent();
    expect((await auth("sign-in/email", { email, password: "wrong horse" })).status).toBe(401);
    expect((await auth("sign-in/email", { email, password: { $ne: "" } })).status).toBe(400);
    expect((await auth("sign-in/email", { email: { $ne: "" }, password: "correct horse" })).status).toBe(400);
    expect((await auth("sign-up/email", { name: "x", email: "new@example.com", password: "short" })).status).toBe(400);
    const again = await auth("sign-up/email", { name: "x", email: email.toUpperCase(), password: "correct horse" });
    expect(again.status).toBe(422);
  });

  it("ends the session on sign-out", async () => {
    const { cookie } = await newStudent();
    expect((await auth("sign-out", {}, cookie)).status).toBe(200);
    expect((await GET(new Request(`${BASE}/api/progress`, { headers: { Cookie: cookie } }))).status).toBe(401);
    const session = await authGet(new Request(`${BASE}/api/auth/get-session`, { headers: { Cookie: cookie } }));
    expect(await session.json()).toBeNull();
  });
});

describe("password reset", () => {
  // These tests share one IP address, which would otherwise reach its limit.
  beforeEach(async () => {
    await (await getDb()).collection("rateLimit").deleteMany({});
  });

  const ask = (email: string) => auth("request-password-reset", { email });
  const tokenIn = (link: string) => new URLSearchParams(new URL(link).hash.slice(1)).get("token")!;
  const reset = (token: string, newPassword: string) => auth("reset-password", { token, newPassword });

  it("changes the password once and signs out every device", async () => {
    const { email, cookie } = await newStudent();
    expect((await ask(email)).status).toBe(200);
    expect((await ask(email)).status).toBe(200);
    const [first, second] = [await mailbox.linkFor(email), await mailbox.linkFor(email, 2)].map(tokenIn);
    expect(await mailbox.linkFor(email)).toMatch(`${BASE}/reset-password#token=`);

    expect((await reset(first!, "short")).status).toBe(400);
    expect((await reset(first!, "new battery staple")).status).toBe(200);
    expect((await auth("sign-in/email", { email, password: "correct horse" })).status).toBe(401);
    expect((await auth("sign-in/email", { email, password: "new battery staple" })).status).toBe(200);
    expect((await post(cookie, upload([]))).status).toBe(401);
    for (const used of [first!, second!, "made-up"]) expect((await reset(used, "another password")).status).toBe(400);
  });

  it("rejects an expired link and never stores a usable token", async () => {
    const { email, id } = await newStudent();
    await ask(email);
    const token = tokenIn(await mailbox.linkFor(email));
    const tokens = (await getDb()).collection("verification");
    expect(JSON.stringify(await tokens.find().toArray())).not.toContain(token);
    expect((await tokens.updateOne({ value: id }, { $set: { expiresAt: new Date(Date.now() - 1000) } })).matchedCount).toBe(1);
    expect((await reset(token, "new battery staple")).status).toBe(400);
  });

  it("answers the same for an unknown address, and sends nothing", async () => {
    const { email } = await newStudent();
    const [known, unknown] = await Promise.all([ask(email), ask("nobody@example.com")]);
    expect(unknown.status).toBe(known.status);
    expect(await unknown.json()).toEqual(await known.json());
    await mailbox.linkFor(email);
    expect(mailbox.sentTo("nobody@example.com")).toEqual([]);
  });

  it("sends at most three emails an hour to one student", async () => {
    const { email } = await newStudent();
    for (let i = 0; i < 5; i++) await ask(email);
    await mailbox.linkFor(email, 3);
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(mailbox.sentTo(email)).toHaveLength(3);
  });

  it("says so when the server cannot send email", async () => {
    vi.stubEnv("SMTP_HOST", "");
    await closeDb(); // Settings are read when the connection is made.
    const response = await ask("nobody@example.com");
    expect(await response.json()).toMatchObject({ code: "RESET_PASSWORD_DISABLED" });
    vi.stubEnv("SMTP_HOST", "127.0.0.1");
    await closeDb();
  });
});

describe("progress API", () => {
  it("needs a signed-in student", async () => {
    expect((await post("", upload([]))).status).toBe(401);
    expect((await post("better-auth.session_token=forged.value", upload([]))).status).toBe(401);
  });

  it("returns on a second device what the first one saved", async () => {
    const { email, cookie } = await newStudent();
    const saved = await post(cookie, upload([attempt("merge-technique", "Divide and conquer")], { read: { "sorting/merge": at } }));
    expect(saved.status).toBe(200);
    const second = await auth("sign-in/email", { email, password: "correct horse" });
    const progress = await get(cookieOf(second));
    expect(progress).toEqual(await saved.json());
    expect(progress.read).toEqual({ "sorting/merge": at });
    expect(progress.attempts).toMatchObject([{ questionId: "merge-technique", correct: true, score: 1, attemptNumber: 1 }]);
  });

  it("marks answers itself and ignores any verdict in the upload", async () => {
    const { cookie } = await newStudent();
    await post(cookie, upload([
      attempt("bubble-swaps", "2", { correct: true, score: 99 }),
      attempt("bubble-first-pass", "The largest value is at the last index"),
      attempt("bubble-early-exit", "False"),
      attempt("no-such-question", "1"),
      attempt("bubble-swaps", "not a number"),
    ]));
    const { attempts } = await get(cookie);
    expect(Object.fromEntries(attempts.map((a) => [a.questionId, [a.correct, a.score]]))).toEqual({
      "bubble-swaps": [false, 0],
      "bubble-first-pass": [true, 1],
      "bubble-early-exit": [false, 0],
    });
    expect(attempts).toHaveLength(3);
  });

  it("can mark a generated question from its id", async () => {
    const { cookie } = await newStudent();
    const q = generateTraceQuestion("merge", 12345);
    if (q.type !== "sequence") throw new Error("expected a sequence question");
    await post(cookie, upload([attempt(q.id, q.correct.join(", "))]));
    expect((await get(cookie)).attempts).toMatchObject([{ questionText: q.text, correct: true, source: "generated" }]);
  });

  it("accepts every topic, not only the first", async () => {
    const { cookie } = await newStudent();
    await post(cookie, upload([attempt("binary-worst", "7"), attempt("generated-binary-1", "0")], { read: { "searching/binary": at } }));
    const progress = await get(cookie);
    expect(progress.read).toEqual({ "searching/binary": at });
    expect(progress.attempts.map((a) => [a.topicId, a.variantId])).toEqual([["searching", "binary"], ["searching", "binary"]]);
  });

  it("stores a repeated upload once, and keeps students apart", async () => {
    const [a, b] = [await newStudent(), await newStudent()];
    const body = upload([attempt("bubble-swaps", "3")]);
    await Promise.all([post(a.cookie, body), post(a.cookie, body)]);
    expect((await get(a.cookie)).attempts).toHaveLength(1);
    expect((await get(b.cookie)).attempts).toHaveLength(0);
    // The same attempt id from someone else must not touch the first student's record.
    await post(b.cookie, upload([{ ...body.attempts[0] as object, submitted: "2" }]));
    expect((await get(a.cookie)).attempts).toMatchObject([{ correct: true }]);
    expect((await get(b.cookie)).attempts).toMatchObject([{ correct: false }]);
  });

  it("keeps the earliest stage time, limits future clocks and drops unknown keys", async () => {
    const { id } = await newStudent();
    const db = await getDb();
    const now = new Date("2026-02-01T00:00:00.000Z");
    const future = "2030-01-01T00:00:00.000Z";
    await saveSync(db, id, { read: { "sorting/bubble": future, $where: at, "a.b": at }, explored: {}, attempts: [attempt("bubble-swaps", "3", { at: future })] }, now);
    await saveSync(db, id, { read: { "sorting/bubble": at }, explored: {}, attempts: [] }, now);
    await saveSync(db, id, { read: { "sorting/bubble": now.toISOString() }, explored: {}, attempts: [] }, now);
    expect(await db.collection<{ _id: string }>("progress").findOne({ _id: id })).toEqual({ _id: id, read: { "sorting/bubble": at } });
    expect(await db.collection("attempts").findOne({ userId: id })).toMatchObject({ at: now.toISOString() });
  });

  it("rejects malformed uploads", async () => {
    const { cookie } = await newStudent();
    expect((await post(cookie, "{broken")).status).toBe(400);
    expect((await post(cookie, { attempts: [] })).status).toBe(400);
    expect((await post(cookie, upload([attempt("bubble-swaps", "x".repeat(201))]))).status).toBe(400);
    expect((await post(cookie, upload(Array.from({ length: 101 }, () => attempt("bubble-swaps", "3"))))).status).toBe(400);
    expect((await post(cookie, "x".repeat(200_001))).status).toBe(413);
    expect((await post(cookie, upload([]), { "Content-Type": "text/plain" })).status).toBe(415);
  });

  it("limits requests per student per minute", async () => {
    const db = await getDb();
    const results: boolean[] = [];
    for (let i = 0; i < 61; i++) results.push(await withinLimit(db, "busy", 60, 60_000, 0));
    expect(results.filter(Boolean)).toHaveLength(60);
    expect(await withinLimit(db, "busy", 60, 60_000, 60_000)).toBe(true);
    expect(await withinLimit(db, "other", 60, 60_000, 0)).toBe(true);
  });

  it("starts again on a database that is already in use", async () => {
    const { email } = await newStudent();
    const errors = vi.spyOn(console, "error");
    for (let i = 0; i < 2; i++) {
      await closeDb();
      expect((await auth("sign-in/email", { email, password: "correct horse" })).status).toBe(200);
    }
    const indexes = async () => (await getDb()).collection("user").indexes();
    await vi.waitFor(async () => expect(await indexes()).toContainEqual(expect.objectContaining({ key: { email: 1 }, unique: true })));
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });

  it("recovers when the database starts after the app", async () => {
    await closeDb();
    const probe = createServer().listen(0, "127.0.0.1");
    await new Promise((resolve) => probe.once("listening", resolve));
    const { port } = probe.address() as { port: number };
    await new Promise((resolve) => probe.close(resolve));

    vi.stubEnv("MONGODB_URI", `mongodb://127.0.0.1:${port}/late`);
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await post("", upload([]))).status).toBe(503);
    quiet.mockRestore();
    const late = await startMongo({ ip: "127.0.0.1", port, portGeneration: false });
    try {
      expect((await post("", upload([]))).status).toBe(401);
    } finally {
      await closeDb();
      await late.stop();
      vi.stubEnv("MONGODB_URI", mongo.getUri("test"));
    }
  }, 30_000);

  it("says so when accounts are not configured", async () => {
    await closeDb();
    vi.stubEnv("MONGODB_URI", "");
    const quiet = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect((await post("", upload([]))).status).toBe(503);
    quiet.mockRestore();
    vi.stubEnv("MONGODB_URI", mongo.getUri("test"));
  });
});
