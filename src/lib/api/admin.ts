import { z } from "zod";
import { assignmentScope } from "@/lib/assignments";

const id = z.string().min(1).max(100);
const announcement = {
  title: z.string().trim().min(1, "Enter a title.").max(120, "Use at most 120 characters for the title."),
  body: z.string().trim().min(1, "Enter a message.").max(2000, "Use at most 2,000 characters for the message."),
};
const assignment = {
  topicId: z.string().max(100),
  variantId: z.string().max(100).nullable(),
  instructions: z.string().trim().max(1000, "Use at most 1,000 characters for the instructions."),
  dueAt: z.iso.datetime("Choose a due date and time.").transform((t) => new Date(t).toISOString()),
};
const known = (a: { topicId: string; variantId: string | null }) => assignmentScope(a) !== null;
const UNKNOWN = "Choose a topic from the list.";

/** Everything an administrator can change. */
export const adminActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("user.suspend"), id }),
  z.object({ action: z.literal("user.restore"), id }),
  z.object({ action: z.literal("user.promote"), id }),
  z.object({ action: z.literal("user.demote"), id }),
  z.object({ action: z.literal("user.sign-out"), id }),
  /** The email is typed again as a safeguard, because deletion cannot be undone. */
  z.object({ action: z.literal("user.delete"), id, email: z.string().max(254) }),
  z.object({ action: z.literal("announcement.create"), ...announcement }),
  z.object({ action: z.literal("announcement.update"), id, ...announcement }),
  z.object({ action: z.literal("announcement.delete"), id }),
  z.object({ action: z.literal("assignment.create"), ...assignment }).refine(known, UNKNOWN),
  z.object({ action: z.literal("assignment.update"), id, ...assignment }).refine(known, UNKNOWN),
  z.object({ action: z.literal("assignment.delete"), id }),
  z.object({ action: z.literal("report.resolve"), id }),
  z.object({ action: z.literal("report.reopen"), id }),
]);

export type AdminAction = z.infer<typeof adminActionSchema>;
