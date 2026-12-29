"use client";

import { useEffect } from "react";
import { reportError } from "@/lib/report-error";

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => reportError(error), [error]);

  return (
    <div role="alert">
      <h1 className="text-3xl">This page stopped working</h1>
      <p className="mt-3 text-muted">Your saved progress has not been changed. Try loading the page again.</p>
      <button type="button" className="btn btn-primary mt-6" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
