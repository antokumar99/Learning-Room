"use client";

import { useSaveState } from "@/lib/progress-store";

export function SavingNotice() {
  const state = useSaveState();
  if (state === "ok") return null;
  return (
    <p role="alert" className="mt-4 border-l-4 border-bad pl-4">
      {state === "blocked" ? (
        <>
          <strong>Progress is not being saved in this browser.</strong> It is blocking storage or has run out of space. You
          can keep working, but new answers may be lost when you close the page.
        </>
      ) : (
        <>
          <strong>Your account is out of reach.</strong> New answers are kept in this browser and will be uploaded when the
          connection returns.
        </>
      )}
    </p>
  );
}
