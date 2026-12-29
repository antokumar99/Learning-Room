"use client";

import { useState } from "react";
import { FormError } from "@/components/account/FormError";
import type { AdminAction } from "@/lib/api/admin";
import { useAdminAction } from "./useAdminAction";

/** Asks once more in place before deleting. */
export function DeleteButton({ action, question }: { action: AdminAction; question: string }) {
  const { run, busy, error } = useAdminAction();
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button type="button" className="btn text-bad" onClick={() => setAsking(true)}>
        Delete
      </button>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={question}>
      <span className="font-semibold">{question}</span>
      <button type="button" className="btn btn-primary" disabled={busy} onClick={() => run(action)}>
        Yes, delete
      </button>
      <button type="button" className="btn" disabled={busy} onClick={() => setAsking(false)}>
        Keep it
      </button>
      <FormError>{error}</FormError>
    </div>
  );
}
