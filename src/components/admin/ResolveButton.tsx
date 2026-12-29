"use client";

import { FormError } from "@/components/account/FormError";
import { useAdminAction } from "./useAdminAction";

export function ResolveButton({ id, resolved }: { id: string; resolved: boolean }) {
  const { run, busy, error } = useAdminAction();
  return (
    <div className="mt-3">
      <button type="button" className="btn" disabled={busy} onClick={() => run({ action: resolved ? "report.reopen" : "report.resolve", id })}>
        {resolved ? "Reopen" : "Mark as resolved"}
      </button>
      <FormError>{error}</FormError>
    </div>
  );
}
