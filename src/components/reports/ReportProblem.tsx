"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import { FormError } from "@/components/account/FormError";
import { MAX_REPORT } from "@/lib/api/reports";
import { sendReport } from "@/lib/report-error";

/** A button that opens a short form. The report carries the page it was sent from. */
export function ReportProblem() {
  const path = usePathname();
  const [state, setState] = useState<"closed" | "open" | "sending" | "sent">("closed");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return setError("Describe the problem first.");
    setState("sending");
    setError(null);
    const response = await sendReport({ kind: "feedback", message, path: path.slice(0, 200) }).catch(() => null);
    if (response?.ok) {
      setMessage("");
      return setState("sent");
    }
    const body = (await response?.json().catch(() => null)) as { message?: string } | null | undefined;
    setError(body?.message ?? "The report could not be sent. Check your connection and try again.");
    setState("open");
  };

  if (state === "closed" || state === "sent") {
    return (
      <div className="flex flex-wrap items-center gap-x-4">
        <button type="button" className="link cursor-pointer" onClick={() => setState("open")}>
          Report a problem
        </button>
        <span role="status" className="text-good">
          {state === "sent" && "Thank you. Your report was sent."}
        </span>
      </div>
    );
  }
  return (
    <form noValidate onSubmit={submit} className="w-full max-w-xl space-y-3">
      <label className="block font-semibold">
        What is wrong on this page?
        <textarea className="field mt-1 min-h-24 py-2 font-normal" maxLength={MAX_REPORT} value={message} onChange={(e) => setMessage(e.target.value)} autoFocus />
      </label>
      <p className="text-muted">For example a wrong answer, or something that does not work. Do not include passwords.</p>
      <FormError>{error}</FormError>
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="btn btn-primary" disabled={state === "sending"}>
          Send report
        </button>
        <button type="button" className="btn" onClick={() => setState("closed")}>
          Cancel
        </button>
      </div>
    </form>
  );
}
