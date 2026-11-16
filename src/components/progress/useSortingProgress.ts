"use client";

import { SORTING_LESSON as lesson } from "@/content/dsa/sorting";
import { SORTING_QUESTIONS } from "@/content/dsa/sorting-questions";
import { lessonStatus, recommend, type Recommendation } from "@/lib/progress";
import { useProgress } from "@/lib/progress-store";

/** Sorting is the only topic so far. A second topic will need this to combine lessons. */
export function useSortingProgress() {
  const progress = useProgress();
  const statuses = lessonStatus(progress, lesson, SORTING_QUESTIONS);
  return { progress, statuses, next: recommend(statuses, lesson.requiredAccuracy) };
}

export const roomHref = (r: Pick<Recommendation, "variantId" | "stage">) =>
  `/subjects/${lesson.subjectId}/${lesson.topicId}?variant=${r.variantId}&stage=${r.stage}`;
