"use client";

import Link from "next/link";
import { isEmpty } from "@/lib/progress";
import { roomHref } from "@/lib/progress";
import { useLessonProgress } from "./useLessonProgress";

/** Shown on the home page once the student has started. */
export function NextStep() {
  const { progress, next } = useLessonProgress();
  if (isEmpty(progress) || !next) return null;
  return (
    <section className="panel border-l-4 border-l-marker p-5">
      <h2 className="text-xl">Pick up where you left off</h2>
      <p className="mt-1">
        <Link href={roomHref(next.lesson, next.variantId, next.stage)} className="link">
          {next.title}
        </Link>
        <span className="text-muted">. {next.reason}</span>
      </p>
    </section>
  );
}
