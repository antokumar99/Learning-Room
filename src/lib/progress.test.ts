import { describe, expect, it } from "vitest";
import { SORTING_LESSON } from "@/content/dsa/sorting";
import { SORTING_QUESTIONS } from "@/content/dsa/sorting-questions";
import { SEARCHING_LESSON } from "@/content/dsa/searching";
import { SEARCHING_QUESTIONS } from "@/content/dsa/searching-questions";
import { EMPTY_PROGRESS, addAttempt, lessonStatus, markStage, mergeProgress, recommend, recommendAcross, type Progress } from "./progress";

const at = "2026-01-01T00:00:00.000Z";
const answer = (p: Progress, questionId: string, correct: boolean) =>
  addAttempt(p, {
    id: crypto.randomUUID(), topicId: "sorting", variantId: questionId.split("-")[0]!, questionId, questionText: "q",
    source: "bank", submitted: "x", correct, score: correct ? 1 : 0, marks: 1, hintsUsed: 0, feedback: "", at,
  });
const status = (p: Progress) => lessonStatus(p, SORTING_LESSON, SORTING_QUESTIONS);
const next = (p: Progress) => recommend(status(p), SORTING_LESSON.requiredAccuracy);
const bubble = SORTING_QUESTIONS.filter((q) => q.variantId === "bubble").map((q) => q.id);

describe("mergeProgress", () => {
  it("joins two devices without duplicates and renumbers by time", () => {
    const base = answer(EMPTY_PROGRESS, "merge-ties", false).attempts[0]!;
    const early = { ...base, id: "a", at: "2026-01-01T00:00:00.000Z" };
    const late = { ...base, id: "b", at: "2026-01-02T00:00:00.000Z", correct: true };
    const server = { ...EMPTY_PROGRESS, read: { "sorting/merge": at }, attempts: [late] };
    const local = { ...EMPTY_PROGRESS, explored: { "sorting/merge": at }, attempts: [early, { ...late, correct: false }] };
    const merged = mergeProgress(server, local);
    expect(merged.attempts.map((a) => [a.id, a.attemptNumber, a.correct])).toEqual([["a", 1, false], ["b", 2, true]]);
    expect(status(merged)[3]).toMatchObject({ read: true, explored: true });
  });
});

describe("progress", () => {
  it("numbers repeat attempts and uses the latest one", () => {
    let p = answer(EMPTY_PROGRESS, bubble[0]!, true);
    p = answer(p, bubble[0]!, false);
    expect(p.attempts.map((a) => a.attemptNumber)).toEqual([1, 2]);
    expect(status(p)[0]).toMatchObject({ attempts: 2, accuracy: 0.5, bankCorrect: 0 });
  });

  it("walks through the stages in order", () => {
    let p = EMPTY_PROGRESS;
    expect(next(p)).toMatchObject({ variantId: "bubble", stage: "learn" });
    p = markStage(p, "read", "sorting/bubble", at);
    expect(next(p)).toMatchObject({ variantId: "bubble", stage: "explore" });
    p = markStage(p, "explored", "sorting/bubble", at);
    expect(next(p)).toMatchObject({ variantId: "bubble", stage: "practice" });
    for (const id of bubble.slice(0, 3)) p = answer(p, id, true);
    expect(status(p)[0]!.complete).toBe(false);
    p = answer(p, bubble[3]!, true);
    expect(status(p)[0]!.complete).toBe(true);
    expect(next(p)).toMatchObject({ variantId: "selection", stage: "learn" });
  });

  it("recommends revisiting only after enough weak attempts", () => {
    let p = answer(answer(EMPTY_PROGRESS, "merge-ties", false), "merge-trace", false);
    expect(next(p)?.variantId).toBe("bubble");
    p = answer(p, "merge-comparisons", false);
    expect(next(p)).toMatchObject({ variantId: "merge", stage: "learn", title: "Revisit merge sort" });
  });

  it("has nothing to recommend once everything is complete", () => {
    let p = EMPTY_PROGRESS;
    for (const v of SORTING_LESSON.variants) p = markStage(markStage(p, "read", `sorting/${v.id}`, at), "explored", `sorting/${v.id}`, at);
    for (const q of SORTING_QUESTIONS) p = answer(p, q.id, true);
    expect(next(p)).toBeNull();
  });
});

describe("recommendAcross", () => {
  const across = (p: Progress) =>
    recommendAcross(
      ([[SORTING_LESSON, SORTING_QUESTIONS], [SEARCHING_LESSON, SEARCHING_QUESTIONS]] as const).map(([lesson, questions]) => {
        const statuses = lessonStatus(p, lesson, questions);
        return { lesson, statuses, next: recommend(statuses, lesson.requiredAccuracy) };
      }),
    );

  it("starts with the first lesson, then stays with the one in progress", () => {
    expect(across(EMPTY_PROGRESS)?.lesson.topicId).toBe("sorting");
    expect(across(markStage(EMPTY_PROGRESS, "read", "searching/linear", at))).toMatchObject({ variantId: "linear", stage: "explore" });
  });

  it("puts a weak area in any lesson first", () => {
    let p = markStage(EMPTY_PROGRESS, "read", "searching/linear", at);
    for (const id of ["merge-ties", "merge-trace", "merge-comparisons"]) p = answer(p, id, false);
    expect(across(p)).toMatchObject({ variantId: "merge", revisit: true });
  });
});
