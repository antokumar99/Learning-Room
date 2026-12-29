"use client";

import { LESSONS } from "@/content/catalogue";
import { questionsFor } from "@/content/lookup";
import { lessonStatus, recommend, recommendAcross } from "@/lib/progress";
import { useProgress } from "@/lib/progress-store";
import type { Lesson } from "@/types/lesson";
import type { Stage } from "@/lib/progress";

/** Progress in every lesson, and the one thing to do next. */
export function useLessonProgress() {
  const progress = useProgress();
  const lessons = LESSONS.map((lesson) => {
    const statuses = lessonStatus(progress, lesson, questionsFor(lesson.topicId));
    return { lesson, statuses, next: recommend(statuses, lesson.requiredAccuracy) };
  });
  return { progress, lessons, next: recommendAcross(lessons) };
}

export const roomHref = (lesson: Lesson, variantId: string, stage: Stage) =>
  `/subjects/${lesson.subjectId}/${lesson.topicId}?variant=${variantId}&stage=${stage}`;
