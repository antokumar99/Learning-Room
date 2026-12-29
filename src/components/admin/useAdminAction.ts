"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { AdminAction } from "@/lib/api/admin";

/** Send one change, then reload the page's figures. */
export function useAdminAction() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (action: AdminAction): Promise<boolean> => {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(action),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { message?: string } | null;
        setError(body?.message ?? "The change was not saved. Try again.");
        return false;
      }
      router.refresh();
      return true;
    } catch {
      setError("The server could not be reached. The change was not saved.");
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { run, busy, error, setError };
}
