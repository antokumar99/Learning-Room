import { LESSONS } from "@/content/catalogue";
import { questionsFor } from "@/content/lookup";
import { lessonStatus, type Progress } from "./progress";

export interface Assignment {
  id: string;
  topicId: string;
  /** Null for the whole topic. */
  variantId: string | null;
  instructions: string;
  dueAt: string;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  createdAt: string;
}

export interface Notices {
  announcements: Announcement[];
  assignments: Assignment[];
}

export type AssignmentState = "on-time" | "late" | "open" | "overdue";

export const STATE_LABEL: Record<AssignmentState, string> = {
  "on-time": "Completed",
  late: "Completed late",
  open: "To do",
  overdue: "Overdue",
};

/** Work finished by the deadline stays on time, whatever happens to later answers. */
export function assignmentState(doneByDue: boolean, doneNow: boolean, dueAt: string, now: string): AssignmentState {
  if (doneByDue) return "on-time";
  if (doneNow) return "late";
  return now > dueAt ? "overdue" : "open";
}

type Target = Pick<Assignment, "topicId" | "variantId">;

/** The lesson and algorithms an assignment covers, or null if they no longer exist. */
export function assignmentScope({ topicId, variantId }: Target) {
  const lesson = LESSONS.find((l) => l.topicId === topicId);
  const variants = lesson?.variants.filter((v) => variantId === null || v.id === variantId) ?? [];
  return lesson && variants.length > 0 ? { lesson, variants } : null;
}

export function assignmentTitle(target: Target): string {
  const scope = assignmentScope(target);
  if (!scope) return "Removed topic";
  return target.variantId === null ? `${scope.lesson.title} (whole topic)` : scope.variants[0]!.title;
}

/** Progress as it stood at a moment in time. */
export function progressUntil(progress: Progress, until: string): Progress {
  const before = (stages: Record<string, string>) => Object.fromEntries(Object.entries(stages).filter(([, at]) => at <= until));
  return {
    version: 1,
    read: before(progress.read),
    explored: before(progress.explored),
    attempts: progress.attempts.filter((a) => a.at <= until),
  };
}

function isDone(progress: Progress, target: Target): boolean {
  const scope = assignmentScope(target);
  if (!scope) return false;
  const complete = new Set(
    lessonStatus(progress, scope.lesson, questionsFor(scope.lesson.topicId)).filter((s) => s.complete).map((s) => s.variantId),
  );
  return scope.variants.every((v) => complete.has(v.id));
}

export const stateFor = (progress: Progress, a: Assignment, now: string): AssignmentState =>
  assignmentState(isDone(progressUntil(progress, a.dueAt), a), isDone(progress, a), a.dueAt, now);
