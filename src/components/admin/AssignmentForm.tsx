"use client";

import { useState } from "react";
import { FormError } from "@/components/account/FormError";
import { LESSONS } from "@/content/catalogue";
import type { Assignment } from "@/lib/assignments";
import { useIsClient } from "@/lib/progress-store";
import { useAdminAction } from "./useAdminAction";

const WHOLE = "*";

/** The value a datetime-local field expects, in the administrator's own time zone. */
function toLocalInput(iso: string): string {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

/** Creates an assignment, or edits the one it is given. */
export function AssignmentForm({ existing, onDone }: { existing?: Assignment; onDone?: () => void }) {
  const { run, busy, error, setError } = useAdminAction();
  const ready = useIsClient();
  const [target, setTarget] = useState(existing ? `${existing.topicId}/${existing.variantId ?? WHOLE}` : `${LESSONS[0]!.topicId}/${WHOLE}`);
  const [due, setDue] = useState(() => (existing ? toLocalInput(existing.dueAt) : ""));
  const [instructions, setInstructions] = useState(existing?.instructions ?? "");
  const zone = ready ? Intl.DateTimeFormat().resolvedOptions().timeZone : "";

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!due) return setError("Choose a due date and time.");
        const [topicId, variantId] = target.split("/") as [string, string];
        const fields = { topicId, variantId: variantId === WHOLE ? null : variantId, instructions, dueAt: new Date(due).toISOString() };
        const ok = await run(existing ? { action: "assignment.update", id: existing.id, ...fields } : { action: "assignment.create", ...fields });
        if (!ok) return;
        if (!existing) {
          setDue("");
          setInstructions("");
        }
        onDone?.();
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block font-semibold">
          Work to complete
          <select className="field mt-1 font-normal" value={target} onChange={(e) => setTarget(e.target.value)}>
            {LESSONS.map((l) => (
              <optgroup key={l.topicId} label={l.title}>
                <option value={`${l.topicId}/${WHOLE}`}>{l.title} (whole topic)</option>
                {l.variants.map((v) => (
                  <option key={v.id} value={`${l.topicId}/${v.id}`}>
                    {v.title}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <div>
          <label className="block font-semibold">
            Due
            <input
              type="datetime-local"
              className="field mt-1 font-normal"
              value={due}
              onChange={(e) => setDue(e.target.value)}
              aria-describedby="due-zone"
            />
          </label>
          <p id="due-zone" className="mt-1 text-sm text-muted">
            {zone && `In your time zone, ${zone.replaceAll("_", " ")}.`}
          </p>
        </div>
      </div>
      <label className="block font-semibold">
        Instructions (optional)
        <textarea
          className="field mt-1 min-h-20 py-2 font-normal"
          maxLength={1000}
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
        />
      </label>
      <FormError>{error}</FormError>
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {existing ? "Save changes" : "Set assignment"}
        </button>
        {onDone && (
          <button type="button" className="btn" disabled={busy} onClick={onDone}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
