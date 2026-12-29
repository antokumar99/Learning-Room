import "server-only";
import type { Db } from "mongodb";
import type { Announcement, Assignment } from "@/lib/assignments";
import type { AnnouncementDoc, AssignmentDoc } from "./db";

const MAX_LISTED = 200;

export async function listAnnouncements(db: Db, limit = MAX_LISTED): Promise<Announcement[]> {
  const docs = await db.collection<AnnouncementDoc>("announcements").find().sort({ createdAt: -1 }).limit(limit).toArray();
  return docs.map(({ _id, title, body, createdAt }) => ({ id: _id, title, body, createdAt: createdAt.toISOString() }));
}

const toAssignment = ({ _id, topicId, variantId, instructions, dueAt }: AssignmentDoc): Assignment => ({
  id: _id, topicId, variantId, instructions, dueAt,
});

/** Latest deadline first. */
export async function listAssignments(db: Db): Promise<Assignment[]> {
  return (await db.collection<AssignmentDoc>("assignments").find().sort({ dueAt: -1 }).limit(MAX_LISTED).toArray()).map(toAssignment);
}

export async function findAssignment(db: Db, id: string): Promise<Assignment | null> {
  const doc = await db.collection<AssignmentDoc>("assignments").findOne({ _id: id });
  return doc && toAssignment(doc);
}
