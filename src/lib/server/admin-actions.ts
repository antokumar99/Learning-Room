import "server-only";
import type { Db } from "mongodb";
import type { AdminAction } from "@/lib/api/admin";
import { assignmentTitle } from "@/lib/assignments";
import { ADMIN_ROLE, type CurrentUser } from "./auth";
import { userKey, type AnnouncementDoc, type AssignmentDoc, type AttemptDoc, type AuditDoc, type ProgressDoc, type ReportDoc, type UserDoc } from "./db";

/** The request was understood but cannot be carried out. The message is shown to the administrator. */
export class RefusedError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Carry out one change and record it. */
export async function runAdminAction(db: Db, admin: CurrentUser, input: AdminAction): Promise<void> {
  const [action, target] = input.action.startsWith("user.")
    ? await changeUser(db, admin, input as Extract<AdminAction, { action: `user.${string}` }>)
    : await changeNotice(db, input as Exclude<AdminAction, { action: `user.${string}` }>);
  await db.collection<AuditDoc>("audit_log").insertOne({ at: new Date(), adminId: admin.id, adminName: admin.name, action, target });
}

type Logged = readonly [action: string, target: string];

async function changeUser(db: Db, admin: CurrentUser, input: Extract<AdminAction, { action: `user.${string}` }>): Promise<Logged> {
  // Whoever makes a change keeps the role, so the site is never left without an administrator.
  if (input.id === admin.id) throw new RefusedError(400, "You cannot change your own account here.");
  const users = db.collection<UserDoc>("user");
  const _id = userKey(input.id);
  const user = await users.findOne({ _id });
  if (!user) throw new RefusedError(404, "That account no longer exists.");
  const endSessions = () => db.collection("session").deleteMany({ userId: _id });

  switch (input.action) {
    case "user.suspend":
      await users.updateOne({ _id }, { $set: { suspended: true } });
      await endSessions();
      return ["Suspended account", user.email];
    case "user.restore":
      await users.updateOne({ _id }, { $set: { suspended: false } });
      return ["Restored account", user.email];
    case "user.promote":
      if (user.suspended) throw new RefusedError(400, "Restore this account before making it an administrator.");
      await users.updateOne({ _id }, { $set: { role: ADMIN_ROLE } });
      return ["Made administrator", user.email];
    case "user.demote":
      await users.updateOne({ _id }, { $unset: { role: "" } });
      return ["Removed administrator role", user.email];
    case "user.sign-out":
      await endSessions();
      return ["Signed out everywhere", user.email];
    case "user.delete":
      if (input.email.trim().toLowerCase() !== user.email) throw new RefusedError(400, "The email does not match this account.");
      // The way in goes first and the account last, so a failure part-way can be repeated.
      await db.collection("account").deleteMany({ userId: _id });
      await endSessions();
      await db.collection("verification").deleteMany({ value: input.id });
      await db.collection<AttemptDoc>("attempts").deleteMany({ userId: input.id });
      await db.collection<ProgressDoc>("progress").deleteOne({ _id: input.id });
      // The report may still matter, so keep it without the link to a person.
      await db.collection<ReportDoc>("reports").updateMany({ userId: input.id }, { $set: { userId: null } });
      await users.deleteOne({ _id });
      return ["Deleted account", user.email];
  }
}

async function changeNotice(db: Db, input: Exclude<AdminAction, { action: `user.${string}` }>): Promise<Logged> {
  const announcements = db.collection<AnnouncementDoc>("announcements");
  const assignments = db.collection<AssignmentDoc>("assignments");
  const gone = () => new RefusedError(404, "That item no longer exists.");

  switch (input.action) {
    case "announcement.create":
      await announcements.insertOne({ _id: crypto.randomUUID(), title: input.title, body: input.body, createdAt: new Date() });
      return ["Posted announcement", input.title];
    case "announcement.update": {
      const { matchedCount } = await announcements.updateOne({ _id: input.id }, { $set: { title: input.title, body: input.body } });
      if (!matchedCount) throw gone();
      return ["Edited announcement", input.title];
    }
    case "announcement.delete": {
      const removed = await announcements.findOneAndDelete({ _id: input.id });
      if (!removed) throw gone();
      return ["Deleted announcement", removed.title];
    }
    case "assignment.create":
    case "assignment.update": {
      const { topicId, variantId, instructions, dueAt } = input;
      const fields = { topicId, variantId, instructions, dueAt };
      if (input.action === "assignment.create") {
        await assignments.insertOne({ _id: crypto.randomUUID(), ...fields, createdAt: new Date() });
        return ["Set assignment", assignmentTitle(input)];
      }
      const { matchedCount } = await assignments.updateOne({ _id: input.id }, { $set: fields });
      if (!matchedCount) throw gone();
      return ["Edited assignment", assignmentTitle(input)];
    }
    case "assignment.delete": {
      const removed = await assignments.findOneAndDelete({ _id: input.id });
      if (!removed) throw gone();
      return ["Deleted assignment", assignmentTitle(removed)];
    }
    case "report.resolve":
    case "report.reopen": {
      const resolved = input.action === "report.resolve";
      const report = await db.collection<ReportDoc>("reports").findOneAndUpdate({ _id: input.id }, { $set: { resolved } });
      if (!report) throw gone();
      return [resolved ? "Resolved report" : "Reopened report", report.message.slice(0, 80)];
    }
  }
}
