"use client";

import { useEffect } from "react";
import { reportError } from "@/lib/report-error";

/** Reports errors that no other code has handled. */
export function ErrorWatch() {
  useEffect(() => {
    const onError = (e: ErrorEvent) => {
      // Scripts from browser extensions hide their details and are not ours to fix.
      if (e.error) reportError(e.error);
    };
    const onRejection = (e: PromiseRejectionEvent) => reportError(e.reason);
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  return null;
}
