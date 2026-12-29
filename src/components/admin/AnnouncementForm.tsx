"use client";

import { useState } from "react";
import { FormError } from "@/components/account/FormError";
import type { Announcement } from "@/lib/assignments";
import { useAdminAction } from "./useAdminAction";

/** Creates an announcement, or edits the one it is given. */
export function AnnouncementForm({ existing, onDone }: { existing?: Announcement; onDone?: () => void }) {
  const { run, busy, error } = useAdminAction();
  const [title, setTitle] = useState(existing?.title ?? "");
  const [body, setBody] = useState(existing?.body ?? "");

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const ok = await run(
          existing ? { action: "announcement.update", id: existing.id, title, body } : { action: "announcement.create", title, body },
        );
        if (!ok) return;
        if (!existing) {
          setTitle("");
          setBody("");
        }
        onDone?.();
      }}
    >
      <label className="block font-semibold">
        Title
        <input className="field mt-1 font-normal" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />
      </label>
      <label className="block font-semibold">
        Message
        <textarea className="field mt-1 min-h-28 py-2 font-normal" maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} />
      </label>
      <FormError>{error}</FormError>
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {existing ? "Save changes" : "Post announcement"}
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
