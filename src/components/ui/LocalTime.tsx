"use client";

import { useIsClient } from "@/lib/progress-store";

/** A time in the reader's own time zone, which the server does not know. */
export function LocalTime({ at, dateOnly = false }: { at: string; dateOnly?: boolean }) {
  const ready = useIsClient();
  return (
    <time dateTime={at} className="whitespace-nowrap">
      {ready
        ? new Date(at).toLocaleString(undefined, dateOnly ? { dateStyle: "medium" } : { dateStyle: "medium", timeStyle: "short" })
        : at.slice(0, 10)}
    </time>
  );
}
