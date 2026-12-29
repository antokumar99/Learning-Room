import { z } from "zod";
import type { Lesson } from "@/types/lesson";
import type { Question } from "@/types/question";

const attemptSchema = z.object({
  id: z.string(),
  topicId: z.string(),
  variantId: z.string(),
  questionId: z.string(),
  /** Copied in, because a generated question is not stored anywhere else. */
  questionText: z.string(),
  source: z.enum(["bank", "generated"]),
  submitted: z.string(),
  correct: z.boolean(),
  score: z.number(),
  marks: z.number(),
  attemptNumber: z.number(),
  hintsUsed: z.number(),
  feedback: z.string(),
  at: z.string(),
});

export const progressSchema = z.object({
  version: z.literal(1),
  /** Keys are `topic/variant`. */
  read: z.record(z.string(), z.string()),
  explored: z.record(z.string(), z.string()),
  attempts: z.array(attemptSchema),
});

export type Attempt = z.infer<typeof attemptSchema>;
export type Progress = z.infer<typeof progressSchema>;
export type Stage = "learn" | "explore" | "practice" | "review";

export const EMPTY_PROGRESS: Progress = { version: 1, read: {}, explored: {}, attempts: [] };
export const RECENT_ATTEMPTS = 5;
const MIN_ATTEMPTS_TO_JUDGE = 3;

export const variantKey = (topicId: string, variantId: string) => `${topicId}/${variantId}`;

export function markStage(progress: Progress, stage: "read" | "explored", key: string, at: string): Progress {
  if (progress[stage][key]) return progress;
  return { ...progress, [stage]: { ...progress[stage], [key]: at } };
}

export function addAttempt(progress: Progress, attempt: Omit<Attempt, "attemptNumber">): Progress {
  const previous = progress.attempts.filter((a) => a.questionId === attempt.questionId).length;
  return { ...progress, attempts: [...progress.attempts, { ...attempt, attemptNumber: previous + 1 }] };
}

type Unnumbered = Omit<Attempt, "attemptNumber">;

/** Put attempts from any mix of devices in time order and number them per question. */
export function numberAttempts(attempts: readonly Unnumbered[]): Attempt[] {
  const counts = new Map<string, number>();
  return [...attempts]
    .sort((a, b) => (a.at === b.at ? a.id.localeCompare(b.id) : a.at < b.at ? -1 : 1))
    .map((a) => {
      const attemptNumber = (counts.get(a.questionId) ?? 0) + 1;
      counts.set(a.questionId, attemptNumber);
      return { ...a, attemptNumber };
    });
}

/** Combine two copies. For an attempt in both, `primary` wins. */
export function mergeProgress(primary: Progress, other: Progress): Progress {
  const attempts = new Map([...other.attempts, ...primary.attempts].map((a) => [a.id, a]));
  return {
    version: 1,
    read: { ...other.read, ...primary.read },
    explored: { ...other.explored, ...primary.explored },
    attempts: numberAttempts([...attempts.values()]),
  };
}

export const isEmpty = (p: Progress) =>
  p.attempts.length === 0 && Object.keys(p.read).length === 0 && Object.keys(p.explored).length === 0;

export const latestAttempt = (progress: Progress, questionId: string) =>
  progress.attempts.findLast((a) => a.questionId === questionId);

export interface VariantStatus {
  variantId: string;
  title: string;
  read: boolean;
  explored: boolean;
  attempts: number;
  accuracy: number | null;
  recentAccuracy: number | null;
  bankCorrect: number;
  bankTotal: number;
  practised: boolean;
  complete: boolean;
}

const accuracyOf = (attempts: readonly Attempt[]) =>
  attempts.length === 0 ? null : attempts.filter((a) => a.correct).length / attempts.length;

/** The one place that decides whether enough of an algorithm's bank questions are right. */
export const isPractised = (lesson: Lesson, right: number, total: number) => total > 0 && right / total >= lesson.requiredAccuracy;

export function lessonStatus(progress: Progress, lesson: Lesson, questions: readonly Question[]): VariantStatus[] {
  return lesson.variants.map((variant) => {
    const key = variantKey(lesson.topicId, variant.id);
    const attempts = progress.attempts.filter((a) => a.topicId === lesson.topicId && a.variantId === variant.id);
    const bank = questions.filter((q) => q.variantId === variant.id);
    const bankCorrect = bank.filter((q) => latestAttempt(progress, q.id)?.correct).length;
    const practised = isPractised(lesson, bankCorrect, bank.length);
    const read = key in progress.read;
    const explored = key in progress.explored;
    return {
      variantId: variant.id,
      title: variant.title,
      read,
      explored,
      attempts: attempts.length,
      accuracy: accuracyOf(attempts),
      recentAccuracy: accuracyOf(attempts.slice(-RECENT_ATTEMPTS)),
      bankCorrect,
      bankTotal: bank.length,
      practised,
      complete: read && explored && practised,
    };
  });
}

export interface Recommendation {
  variantId: string;
  stage: Stage;
  title: string;
  reason: string;
  /** True when recent answers show a weak area, false when this is simply what comes next. */
  revisit: boolean;
}

/** Simple rules: repair a weak area first, then continue in lesson order. */
export function recommend(statuses: readonly VariantStatus[], threshold: number): Recommendation | null {
  const weak = statuses
    .filter((s) => !s.practised && s.attempts >= MIN_ATTEMPTS_TO_JUDGE && (s.recentAccuracy ?? 1) < threshold)
    .sort((a, b) => (a.recentAccuracy ?? 1) - (b.recentAccuracy ?? 1))[0];
  if (weak) {
    return {
      variantId: weak.variantId,
      stage: "learn",
      title: `Revisit ${weak.title.toLowerCase()}`,
      reason: `${Math.round((weak.recentAccuracy ?? 0) * 100)}% of your recent answers were correct.`,
      revisit: true,
    };
  }
  const next = statuses.find((s) => !s.complete);
  if (!next) return null;
  const name = next.title.toLowerCase();
  if (!next.read) return { variantId: next.variantId, stage: "learn", title: `Read about ${name}`, reason: "Start with the idea and a worked example.", revisit: false };
  if (!next.explored) return { variantId: next.variantId, stage: "explore", title: `Run ${name}`, reason: "Play one simulation through to the end.", revisit: false };
  return {
    variantId: next.variantId,
    stage: "practice",
    title: `Practise ${name}`,
    reason: `${next.bankCorrect} of ${next.bankTotal} questions correct so far.`,
    revisit: false,
  };
}

export interface LessonProgress {
  lesson: Lesson;
  statuses: readonly VariantStatus[];
  next: Recommendation | null;
}

/** Across lessons: repair a weak area, then finish what has been started, then begin the next lesson. */
export function recommendAcross(lessons: readonly LessonProgress[]): (Recommendation & { lesson: Lesson }) | null {
  const unfinished = lessons.flatMap(({ lesson, statuses, next }) =>
    next ? [{ ...next, lesson, started: statuses.some((s) => s.read || s.explored || s.attempts > 0) }] : [],
  );
  return unfinished.find((l) => l.revisit) ?? unfinished.find((l) => l.started) ?? unfinished[0] ?? null;
}

export const roomHref = (lesson: Lesson, variantId: string, stage: Stage) =>
  `/subjects/${lesson.subjectId}/${lesson.topicId}?variant=${variantId}&stage=${stage}`;
