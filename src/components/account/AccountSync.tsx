"use client";

import { useEffect } from "react";
import { authClient } from "@/lib/auth-client";
import { progressStore, useCanImportGuest } from "@/lib/progress-store";

/** Connects the signed-in student to the progress store, and offers to bring guest progress along. */
export function AccountSync() {
  const { data, isPending, error } = authClient.useSession();
  const canImport = useCanImportGuest();
  const userId = data?.user.id ?? null;
  // A failed check does not mean the student signed out, so keep the last known answer.
  const known = !isPending && !error;

  useEffect(() => {
    if (known) progressStore.setOwner(userId);
  }, [known, userId]);

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") void progressStore.sync();
    };
    window.addEventListener("online", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("online", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  if (!canImport) return null;
  return (
    <section aria-label="Progress found in this browser" className="panel mb-8 p-5">
      <p className="text-lg font-semibold">This browser has progress from before you signed in. Is it yours?</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary" onClick={() => progressStore.importGuest()}>
          Add it to my account
        </button>
        <button type="button" className="btn" onClick={() => progressStore.declineGuest()}>
          It isn’t mine
        </button>
      </div>
    </section>
  );
}
