import type { MongoMemoryServer } from "mongodb-memory-server-core";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as exportCsv } from "@/app/api/admin/export/route";
import { POST as act } from "@/app/api/admin/route";
import { POST as authPost } from "@/app/api/auth/[...all]/route";
import { GET as getNotices } from "@/app/api/notices/route";
import { POST as postReport } from "@/app/api/reports/route";
import { GET as getProgress } from "@/app/api/progress/route";
import { questionsFor } from "@/content/lookup";
import { LESSONS } from "@/content/catalogue";
import { correctAnswerText } from "@/engine/evaluation/evaluate";
import type { AdminAction } from "@/lib/api/admin";
import { stateFor, type Assignment, type Notices } from "@/lib/assignments";
import { lessonStatus } from "@/lib/progress";
import { startMongo } from "../../../scripts/mongo.mjs";
import { allStudents, assignmentResults, auditLog, listPeople, needsReview, overview, questionStats, summarise } from "./analytics";
import { toCsv } from "./csv";
import { closeDb, getDb, siteUrl, userKey } from "./db";
import { listReports, openReports } from "./reports";
import { readProgress, saveSync } from "./progress-repo";

const BASE = "http://localhost:3000";
const PASSWORD = "correct horse";
let mongo: MongoMemoryServer;

beforeAll(async () => {
  mongo = await startMongo();
  vi.stubEnv("SMTP_HOST", "");
  vi.stubEnv("MONGODB_URI", mongo.getUri("admin"));
  vi.stubEnv("BETTER_AUTH_URL", BASE);
  vi.stubEnv("BETTER_AUTH_SECRET", "only-for-tests-only-for-tests-only-for-tests");
}, 60_000);
afterAll(async () => {
  await closeDb();
  await mongo?.stop();
});
beforeEach(async () => {
  const db = await getDb();
  for (const name of ["user", "session", "account", "attempts", "progress", "announcements", "assignments", "audit_log", "rateLimit", "rate_limits", "reports"]) {
    await db.collection(name).deleteMany({});
  }
});

const request = (path: string, cookie: string, body?: unknown, headers: Record<string, string> = {}) =>
  new Request(`${BASE}${path}`, {
    ...(body === undefined ? {} : { method: "POST", body: JSON.stringify(body) }),
    headers: { "Content-Type": "application/json", Origin: BASE, Cookie: cookie, ...headers },
  });
const cookieOf = (r: Response) => r.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
const auth = (path: string, body: unknown, cookie = "") => authPost(request(`/api/auth/${path}`, cookie, body));

let count = 0;
async function newUser(name = "Student", admin = false) {
  const email = `person${++count}@example.com`;
  const response = await auth("sign-up/email", { name, email, password: PASSWORD });
  const { user } = (await response.json()) as { user: { id: string } };
  if (admin) await (await getDb()).collection("user").updateOne({ _id: userKey(user.id) }, { $set: { role: "admin" } });
  return { id: user.id, email, name, cookie: cookieOf(response) };
}
const newAdmin = () => newUser("Admin", true);
const send = (cookie: string, action: AdminAction | Record<string, unknown>) => act(request("/api/admin", cookie, action));

const lesson = LESSONS.find((l) => l.topicId === "searching")!;
const bank = questionsFor("searching").filter((q) => q.variantId === "binary");
/** Answers the first `right` binary search questions correctly at `at`, and finishes the other stages. */
const finish = async (userId: string, right: number, at: string) =>
  saveSync(await getDb(), userId, {
    read: { "searching/binary": at },
    explored: { "searching/binary": at },
    attempts: bank.slice(0, right).map((q) => ({ id: crypto.randomUUID(), questionId: q.id, submitted: correctAnswerText(q), hintsUsed: 0, at })),
  });
const answer = async (userId: string, questionId: string, submitted: string, at: string) =>
  saveSync(await getDb(), userId, { read: {}, explored: {}, attempts: [{ id: crypto.randomUUID(), questionId, submitted, hintsUsed: 0, at }] });

const DAY = 86_400_000;
const NOW = new Date();
const daysAgo = (n: number) => new Date(NOW.getTime() - n * DAY).toISOString();

describe("who may use the admin API", () => {
  it("turns away guests and students, and changes nothing", async () => {
    const [student, other] = [await newUser(), await newUser()];
    const action = { action: "user.delete", id: other.id, email: other.email };
    expect((await send("", action)).status).toBe(401);
    expect((await send(student.cookie, action)).status).toBe(403);
    expect((await send(student.cookie, { action: "user.promote", id: student.id })).status).toBe(403);
    expect((await exportCsv(request("/api/admin/export", student.cookie))).status).toBe(403);
    expect((await exportCsv(request("/api/admin/export", ""))).status).toBe(401);
    expect(await (await getDb()).collection("user").countDocuments()).toBe(2);
    expect(await auditLog(await getDb())).toEqual([]);
  });

  it("does not let anyone give themselves a role", async () => {
    await auth("sign-up/email", { name: "x", email: "sneaky@example.com", password: PASSWORD, role: "admin" });
    const { cookie } = await newUser();
    await auth("update-user", { name: "x", role: "admin", suspended: false }, cookie);
    expect(await (await getDb()).collection("user").countDocuments({ role: "admin" })).toBe(0);
  });

  it("applies a removed role at once", async () => {
    const [a, b] = [await newAdmin(), await newAdmin()];
    expect((await send(a.cookie, { action: "user.demote", id: b.id })).status).toBe(200);
    expect((await send(b.cookie, { action: "user.demote", id: a.id })).status).toBe(403);
  });

  it("refuses plain forms and malformed actions", async () => {
    const { cookie } = await newAdmin();
    expect((await act(request("/api/admin", cookie, {}, { "Content-Type": "text/plain" }))).status).toBe(415);
    for (const bad of [{}, { action: "user.explode", id: "1" }, { action: "user.suspend", id: { $ne: "" } }]) expect((await send(cookie, bad)).status).toBe(400);
    expect((await send(cookie, { action: "user.suspend", id: "not-an-id" })).status).toBe(404);
  });
});

describe("managing accounts", () => {
  it("suspends an account at once and restores it with its progress", async () => {
    const [admin, student] = [await newAdmin(), await newUser()];
    await finish(student.id, 2, daysAgo(1));
    expect((await send(admin.cookie, { action: "user.suspend", id: student.id })).status).toBe(200);
    expect((await getProgress(request("/api/progress", student.cookie))).status).toBe(401);
    const refused = await auth("sign-in/email", { email: student.email, password: PASSWORD });
    expect(refused.status).toBe(403);
    expect(await refused.json()).toMatchObject({ code: "ACCOUNT_SUSPENDED" });
    expect(cookieOf(refused)).not.toContain("session_token=ey");

    await send(admin.cookie, { action: "user.restore", id: student.id });
    const again = await auth("sign-in/email", { email: student.email, password: PASSWORD });
    expect(again.status).toBe(200);
    expect(((await (await getProgress(request("/api/progress", cookieOf(again)))).json()) as { attempts: unknown[] }).attempts).toHaveLength(2);
  });

  it("deletes everything about an account, and nothing about others", async () => {
    const [admin, student, other] = [await newAdmin(), await newUser(), await newUser()];
    for (const s of [student, other]) await finish(s.id, 3, daysAgo(1));
    expect((await send(admin.cookie, { action: "user.delete", id: student.id, email: "wrong@example.com" })).status).toBe(400);
    expect((await send(admin.cookie, { action: "user.delete", id: student.id, email: ` ${student.email.toUpperCase()} ` })).status).toBe(200);
    const db = await getDb();
    for (const [name, field] of [["user", "_id"], ["session", "userId"], ["account", "userId"]] as const) {
      expect(await db.collection(name).countDocuments({ [field]: userKey(student.id) }), name).toBe(0);
      expect(await db.collection(name).countDocuments({ [field]: userKey(other.id) }), name).toBe(1);
    }
    expect(await db.collection("attempts").distinct("userId")).toEqual([other.id]);
    expect(await db.collection("progress").countDocuments()).toBe(1);
  });

  it("does not let administrators lock themselves out", async () => {
    const admin = await newAdmin();
    for (const action of ["user.suspend", "user.demote", "user.sign-out"]) expect((await send(admin.cookie, { action, id: admin.id })).status).toBe(400);
    expect((await send(admin.cookie, { action: "user.delete", id: admin.id, email: admin.email })).status).toBe(400);
  });

  it("searches literally, filters and pages", async () => {
    await newAdmin();
    for (let i = 0; i < 21; i++) await newUser(`Student ${String(i).padStart(2, "0")}`);
    const target = await newUser("A.* (odd)");
    const db = await getDb();
    const base = { search: "", show: "all", sort: "name", page: 1 } as const;
    expect((await listPeople(db, { ...base, search: ".*" })).rows.map((r) => r.id)).toEqual([target.id]);
    expect((await listPeople(db, { ...base, search: target.email.toUpperCase() })).total).toBe(1);
    expect((await listPeople(db, { ...base, show: "admins" })).total).toBe(1);
    const last = await listPeople(db, { ...base, show: "students", page: 99 });
    expect([last.total, last.pages, last.page, last.rows.at(-1)?.name]).toEqual([22, 2, 2, "Student 20"]);
  }, 30_000);

  it("records who did what", async () => {
    const [admin, student] = [await newAdmin(), await newUser()];
    await send(admin.cookie, { action: "user.sign-out", id: student.id });
    await send(admin.cookie, { action: "announcement.create", title: "Welcome", body: "Hello" });
    expect(await auditLog(await getDb())).toMatchObject([
      { adminName: "Admin", action: "Posted announcement", target: "Welcome" },
      { action: "Signed out everywhere", target: student.email },
    ]);
  });
});

describe("notices", () => {
  it("shows students what an administrator publishes, edits and removes", async () => {
    const [admin, student] = [await newAdmin(), await newUser()];
    const read = async () => (await (await getNotices(request("/api/notices", student.cookie))).json()) as Notices;
    const work = { topicId: "searching", variantId: "binary", instructions: "", dueAt: "2030-01-01T10:00:00Z" };
    await send(admin.cookie, { action: "announcement.create", title: "One", body: "Text" });
    expect((await send(admin.cookie, { action: "assignment.create", ...work })).status).toBe(200);
    const { announcements: [note], assignments: [task] } = await read();
    expect(task).toMatchObject({ variantId: "binary", dueAt: "2030-01-01T10:00:00.000Z" });

    await send(admin.cookie, { action: "announcement.update", id: note!.id, title: "Two", body: "Text" });
    await send(admin.cookie, { action: "assignment.update", id: task!.id, ...work, variantId: null });
    expect(await read()).toMatchObject({ announcements: [{ title: "Two" }], assignments: [{ variantId: null }] });
    await send(admin.cookie, { action: "announcement.delete", id: note!.id });
    await send(admin.cookie, { action: "assignment.delete", id: task!.id });
    expect(await read()).toEqual({ announcements: [], assignments: [] });
    expect((await send(admin.cookie, { action: "assignment.delete", id: task!.id })).status).toBe(404);

    expect((await getNotices(request("/api/notices", ""))).status).toBe(401);
    expect((await send(admin.cookie, { action: "announcement.create", title: " ", body: "x" })).status).toBe(400);
    expect((await send(admin.cookie, { action: "assignment.create", ...work, variantId: "nope" })).status).toBe(400);
    expect((await send(admin.cookie, { action: "assignment.create", ...work, dueAt: "tomorrow" })).status).toBe(400);
  });
});

describe("figures", () => {
  it("agree with the student's own page", async () => {
    const db = await getDb();
    const [a, b] = [await newUser(), await newUser()];
    await finish(a.id, 4, daysAgo(3));
    await finish(b.id, 5, daysAgo(3));
    // A later wrong answer takes a question back, so only the latest counts.
    await answer(b.id, bank[0]!.id, "No value appears twice", daysAgo(2));
    await answer(b.id, bank[1]!.id, "7", daysAgo(2));
    await answer(b.id, "generated-binary-1", "0", daysAgo(1));
    const summaries = await summarise(db, [a.id, b.id]);
    for (const id of [a.id, b.id]) {
      const own = lessonStatus(await readProgress(db, id), lesson, questionsFor("searching")).find((s) => s.variantId === "binary")!;
      expect(summaries.get(id)!.variants["searching/binary"]).toEqual({ read: own.read, explored: own.explored, right: own.bankCorrect, complete: own.complete });
    }
    expect(summaries.get(a.id)).toMatchObject({ completed: 1, answers: 4, correct: 4, lastActive: daysAgo(3) });
    expect(summaries.get(b.id)).toMatchObject({ completed: 0, answers: 8, correct: 5, lastActive: daysAgo(1) });
  });

  it("judge assignments by the deadline, the same way for students and administrators", async () => {
    const db = await getDb();
    const people = { onTime: await newUser(), late: await newUser(), slipped: await newUser(), idle: await newUser() };
    await finish(people.onTime.id, 5, daysAgo(5));
    await finish(people.late.id, 5, daysAgo(1));
    await finish(people.slipped.id, 4, daysAgo(5));
    await answer(people.slipped.id, bank[1]!.id, "7", daysAgo(1));
    await newAdmin();
    const task: Assignment = { id: "t", topicId: "searching", variantId: "binary", instructions: "", dueAt: daysAgo(3) };
    const results = await assignmentResults(db, task, NOW);
    expect(results).toHaveLength(4);
    const states = async (t: Assignment) => Object.fromEntries((await assignmentResults(db, t, NOW)).map((r) => [r.id, r.state]));
    expect(await states(task)).toEqual({ [people.onTime.id]: "on-time", [people.late.id]: "late", [people.slipped.id]: "on-time", [people.idle.id]: "overdue" });
    for (const r of results) expect(stateFor(await readProgress(db, r.id), task, NOW.toISOString())).toBe(r.state);
    expect((await states({ ...task, variantId: null, dueAt: daysAgo(-1) }))[people.onTime.id]).toBe("open");
  });

  it("measure questions by each student's first try, leaving administrators out", async () => {
    const db = await getDb();
    const admin = await newAdmin();
    await answer(admin.id, "binary-mid", "7", daysAgo(1));
    for (let i = 0; i < 5; i++) {
      const { id } = await newUser();
      await answer(id, "binary-mid", i === 0 ? "6" : i === 4 ? "13" : "7", daysAgo(2));
      await answer(id, "binary-mid", "6", daysAgo(1));
    }
    const stats = (await questionStats(db)).find((s) => s.question.id === "binary-mid")!;
    expect(stats).toMatchObject({ students: 5, firstTry: 0.2, answers: 10, commonWrong: [{ answer: "7", count: 3 }, { answer: "13", count: 1 }] });
    expect(needsReview(stats)).toBe(true);
  });

  it("summarise the class, including an empty one", async () => {
    const db = await getDb();
    expect(await overview(db)).toMatchObject({ students: 0, answers: 0, accuracy: null, struggling: [] });
    const [good, weak] = [await newUser("Good"), await newUser("Weak")];
    await finish(good.id, 5, daysAgo(1));
    for (let i = 0; i < 5; i++) await answer(weak.id, "binary-mid", "7", daysAgo(1));
    const o = await overview(db, NOW);
    expect(o).toMatchObject({ students: 2, activeThisWeek: 2, answers: 10, accuracy: 0.5, struggling: [{ name: "Weak", accuracy: 0 }] });
    expect(o.activity).toHaveLength(14);
    expect(o.activity.at(-2)).toEqual({ day: daysAgo(1).slice(0, 10), count: 10 });
    expect(o.outcomes.find((x) => x.key === "searching/binary")).toMatchObject({ read: 1, explored: 1, complete: 1 });
    expect((await allStudents(db)).map((s) => s.name)).toEqual(["Good", "Weak"]);
  });
});

describe("CSV", () => {
  it("quotes cells and disarms formulas", () => {
    expect(toCsv([['=HYPERLINK("x")', 'say "hi", ok', -5, null]])).toBe('\uFEFF"\'=HYPERLINK(""x"")","say ""hi"", ok","-5",""\r\n');
  });

  it("lists students and assignment results", async () => {
    const [admin, student] = [await newAdmin(), await newUser("@cmd")];
    await finish(student.id, 5, daysAgo(1));
    const response = await exportCsv(request("/api/admin/export", admin.cookie));
    expect(response.headers.get("content-disposition")).toContain("students-");
    const lines = (await response.text()).trim().split("\r\n");
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain(`"'@cmd","${student.email}"`);

    await send(admin.cookie, { action: "assignment.create", topicId: "searching", variantId: "binary", instructions: "", dueAt: daysAgo(-1) });
    const { assignments } = (await (await getNotices(request("/api/notices", student.cookie))).json()) as Notices;
    const results = await (await exportCsv(request(`/api/admin/export?assignment=${assignments[0]!.id}`, admin.cookie))).text();
    expect(results).toContain('"Completed","5","5"');
    expect((await exportCsv(request("/api/admin/export?assignment=x", admin.cookie))).status).toBe(404);
  });
});

describe("reports", () => {
  const report = (cookie: string, body: unknown, from = "10.0.0.1") => postReport(request("/api/reports", cookie, body, { "x-forwarded-for": from }));
  const wrong = { kind: "feedback", message: "Question 2 looks wrong", path: "/subjects/dsa/trees" };

  it("reach administrators, who can resolve them, and lose their author when the account goes", async () => {
    const [admin, student] = [await newAdmin(), await newUser("Mina")];
    expect((await report(student.cookie, wrong)).status).toBe(200);
    expect((await report("", wrong)).status).toBe(200);
    const db = await getDb();
    const list = await listReports(db);
    expect(list.map((r) => r.userName).sort()).toEqual(["Mina", null]);
    expect((await send(student.cookie, { action: "report.resolve", id: list[0]!.id })).status).toBe(403);
    expect((await send(admin.cookie, { action: "report.resolve", id: list[0]!.id })).status).toBe(200);
    expect(await openReports(db)).toBe(1);
    await send(admin.cookie, { action: "user.delete", id: student.id, email: student.email });
    expect((await listReports(db)).map((r) => r.userId)).toEqual([null, null]);
  });

  it("count a repeated error once and reopen it if it comes back", async () => {
    const admin = await newAdmin();
    const error = { kind: "error", message: "TypeError: x", path: "/" };
    for (let i = 0; i < 3; i++) await report(admin.cookie, error);
    const db = await getDb();
    const [only] = await listReports(db);
    expect(only).toMatchObject({ count: 3, resolved: false, userId: null });
    await send(admin.cookie, { action: "report.resolve", id: only!.id });
    await report("", error);
    expect(await listReports(db)).toMatchObject([{ count: 4, resolved: false }]);
  });

  it("are checked and limited", async () => {
    for (const bad of [{}, { ...wrong, message: " " }, { ...wrong, message: "x".repeat(1001) }, { ...wrong, path: "https://example.com" }]) {
      expect((await report("", bad)).status).toBe(400);
    }
    const statuses = [];
    for (let i = 0; i < 11; i++) statuses.push((await report("", wrong)).status);
    expect(statuses.filter((s) => s === 200)).toHaveLength(10);
    expect(statuses.at(-1)).toBe(429);
    expect((await report("", wrong, "10.0.0.2")).status).toBe(200);
  });
});

describe("the site's address", () => {
  it("is found on the live site only, and an explicit setting wins", () => {
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "room.example.app");
    vi.stubEnv("VERCEL_ENV", "production");
    expect(siteUrl()).toBe(BASE);
    vi.stubEnv("BETTER_AUTH_URL", "");
    expect(siteUrl()).toBe("https://room.example.app");
    vi.stubEnv("VERCEL_ENV", "preview");
    expect(() => siteUrl()).toThrow("BETTER_AUTH_URL");
    vi.stubEnv("BETTER_AUTH_URL", BASE);
  });
});
