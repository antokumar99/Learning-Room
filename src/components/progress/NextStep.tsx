"use client";

import Link from "next/link";
import { isEmpty } from "@/lib/progress";
import { roomHref, useSortingProgress } from "./useSortingProgress";

/** Shown on the home page once the student has started. */
export function NextStep() {
  const { progress, next } = useSortingProgress();
  if (isEmpty(progress) || !next) return null;
  return (
    <section className="border-l-4 border-marker pl-5">
      <h2 className="text-xl">Pick up where you left off</h2>
      <p className="mt-1">
        <Link href={roomHref(next)} className="link">
          {next.title}
        </Link>
        <span className="text-muted">. {next.reason}</span>
      </p>
    </section>
  );
}
