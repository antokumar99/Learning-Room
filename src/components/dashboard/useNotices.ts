"use client";

import { useEffect, useState } from "react";
import type { Notices } from "@/lib/assignments";
import { useOwner } from "@/lib/progress-store";

/** Assignments and announcements for whoever is signed in. */
export function useNotices(): { status: "guest" | "loading" | "failed" } | { status: "ready"; notices: Notices } {
  const owner = useOwner();
  const [result, setResult] = useState<{ owner: string; notices: Notices | null }>();

  useEffect(() => {
    if (!owner) return;
    let current = true;
    fetch("/api/notices")
      .then((r) => (r.ok ? (r.json() as Promise<Notices>) : null))
      .catch(() => null)
      .then((notices) => {
        if (current) setResult({ owner, notices });
      });
    return () => {
      current = false;
    };
  }, [owner]);

  if (!owner) return { status: "guest" };
  // An answer that belongs to a previous student is never shown.
  if (result?.owner !== owner) return { status: "loading" };
  return result.notices ? { status: "ready", notices: result.notices } : { status: "failed" };
}
