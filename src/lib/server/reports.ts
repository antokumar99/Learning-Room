import "server-only";
import { createHash } from "node:crypto";
import type { Db } from "mongodb";
import type { ReportInput } from "@/lib/api/reports";
import { userKey, type ReportDoc, type UserDoc } from "./db";

const KEPT_MS = 180 * 86_400_000;
const MAX_LISTED = 100;

/** Store a report. The same error on the same page is counted on one record, so a fault cannot fill the database. */
export async function saveReport(db: Db, { kind, message, path }: ReportInput, userId: string | null, now = new Date()) {
  const _id = kind === "error" ? createHash("sha256").update(`${path}\n${message}`).digest("hex") : crypto.randomUUID();
  await db.collection<ReportDoc>("reports").updateOne(
    { _id },
    {
      $setOnInsert: { kind, message, path, firstAt: now, userId: kind === "feedback" ? userId : null },
      // An error that comes back after being resolved is open again.
      $set: { lastAt: now, resolved: false, expiresAt: new Date(now.getTime() + KEPT_MS) },
      $inc: { count: 1 },
    },
    { upsert: true },
  );
}

/** Open reports first, then the most recent. */
export async function listReports(db: Db) {
  const docs = await db.collection<ReportDoc>("reports").find().sort({ resolved: 1, lastAt: -1 }).limit(MAX_LISTED).toArray();
  const ids = [...new Set(docs.flatMap((d) => d.userId ?? []))].map(userKey);
  const users = await db.collection<UserDoc>("user").find({ _id: { $in: ids } }).toArray();
  const names = new Map(users.map((u) => [u._id.toString(), u.name]));
  return docs.map(({ _id, kind, message, path, count, resolved, lastAt, userId }) => ({
    id: _id, kind, message, path, count, resolved, lastAt: lastAt.toISOString(), userId, userName: (userId && names.get(userId)) ?? null,
  }));
}

export const openReports = (db: Db) => db.collection<ReportDoc>("reports").countDocuments({ resolved: false });
