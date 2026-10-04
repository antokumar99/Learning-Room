import "server-only";
import type { Db } from "mongodb";
import { SORTING_LESSON } from "@/content/dsa/sorting";
import { findQuestion } from "@/content/lookup";
import { evaluate, rawFromSubmitted } from "@/engine/evaluation/evaluate";
import type { SyncRequest } from "@/lib/api/sync";
import { numberAttempts, variantKey, type Progress } from "@/lib/progress";
import { MARKS } from "@/types/question";
import type { AttemptDoc, ProgressDoc } from "./db";

const MAX_ATTEMPTS_RETURNED = 2000;

const KNOWN_VARIANTS = new Set([SORTING_LESSON].flatMap((l) => l.variants.map((v) => variantKey(l.topicId, v.id))));

export async function readProgress(db: Db, userId: string): Promise<Progress> {
  const [stages, attempts] = await Promise.all([
    db.collection<ProgressDoc>("progress").findOne({ _id: userId }),
    db.collection<AttemptDoc>("attempts").find({ userId }).sort({ at: -1 }).limit(MAX_ATTEMPTS_RETURNED).toArray(),
  ]);
  return {
    version: 1,
    read: stages?.read ?? {},
    explored: stages?.explored ?? {},
    attempts: numberAttempts(
      attempts.map((a) => ({
        id: a.attemptId,
        topicId: a.topicId,
        variantId: a.variantId,
        questionId: a.questionId,
        questionText: a.questionText,
        source: a.source,
        submitted: a.submitted,
        correct: a.correct,
        score: a.score,
        marks: a.marks,
        hintsUsed: a.hintsUsed,
        feedback: a.feedback,
        at: a.at,
      })),
    ),
  };
}

/** Store an upload. Sending the same upload twice has no further effect. */
export async function saveSync(db: Db, userId: string, sync: SyncRequest, now = new Date()): Promise<void> {
  // A device clock may be wrong; never record a time in the future.
  const time = (at: string) => new Date(Math.min(Date.parse(at), now.getTime())).toISOString();

  const earliest: Record<string, string> = {};
  for (const stage of ["read", "explored"] as const) {
    for (const [key, at] of Object.entries(sync[stage])) {
      if (KNOWN_VARIANTS.has(key)) earliest[`${stage}.${key}`] = time(at);
    }
  }
  if (Object.keys(earliest).length > 0) {
    await db.collection<ProgressDoc>("progress").updateOne({ _id: userId }, { $min: earliest }, { upsert: true });
  }

  const docs = sync.attempts.flatMap((a): AttemptDoc[] => {
    const question = findQuestion(a.questionId);
    if (!question) return []; // The question has since been removed.
    const result = evaluate(question, rawFromSubmitted(question, a.submitted));
    if (result.status === "invalid") return [];
    const correct = result.status === "correct";
    const marks = MARKS[question.difficulty];
    return [
      {
        _id: `${userId}:${a.id}`,
        userId,
        attemptId: a.id,
        topicId: question.topicId,
        variantId: question.variantId,
        questionId: question.id,
        questionText: question.text,
        source: question.source,
        submitted: a.submitted,
        correct,
        score: correct ? marks : 0,
        marks,
        hintsUsed: Math.min(a.hintsUsed, question.hints.length),
        feedback: correct ? question.explanation : result.feedback,
        at: time(a.at),
        receivedAt: now,
      },
    ];
  });
  if (docs.length > 0) {
    await db.collection<AttemptDoc>("attempts").bulkWrite(
      docs.map(({ _id, ...doc }) => ({ updateOne: { filter: { _id }, update: { $setOnInsert: doc }, upsert: true } })),
      { ordered: false },
    );
  }
}
