import "server-only";
import type { Db } from "mongodb";
import type { RateDoc } from "./db";

/** Count one use of `key`. True while it is within `max` uses per fixed window. */
export async function withinLimit(db: Db, key: string, max: number, windowMs: number, now = Date.now()): Promise<boolean> {
  const window = Math.floor(now / windowMs);
  const doc = await db
    .collection<RateDoc>("rate_limits")
    .findOneAndUpdate(
      { _id: `${key}:${window}` },
      { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((window + 2) * windowMs) } },
      { upsert: true, returnDocument: "after" },
    );
  return (doc?.count ?? 0) <= max;
}
