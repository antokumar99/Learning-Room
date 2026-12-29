"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FormError } from "@/components/account/FormError";
import type { AdminAction } from "@/lib/api/admin";
import type { Person } from "@/lib/server/analytics";
import { useAdminAction } from "./useAdminAction";

type Simple = "user.suspend" | "user.restore" | "user.promote" | "user.demote" | "user.sign-out";

const EXPLAIN: Record<Simple, { label: string; text: string; done: string }> = {
  "user.suspend": { label: "Suspend account", text: "They will be signed out now and cannot sign in until you restore the account. Their progress is kept.", done: "The account is suspended." },
  "user.restore": { label: "Restore account", text: "They will be able to sign in again.", done: "The account is restored." },
  "user.promote": { label: "Make administrator", text: "They will see every student's records and can change or delete any account, including yours.", done: "They are now an administrator." },
  "user.demote": { label: "Remove administrator role", text: "They will lose access to these pages at once.", done: "They are no longer an administrator." },
  "user.sign-out": { label: "Sign out everywhere", text: "Every device they are signed in on will be signed out.", done: "They are signed out everywhere." },
};

export function AccountActions({ person }: { person: Person }) {
  const router = useRouter();
  const { run, busy, error, setError } = useAdminAction();
  const [asking, setAsking] = useState<Simple | "user.delete" | null>(null);
  const [email, setEmail] = useState("");
  const [done, setDone] = useState<string | null>(null);

  const ask = (action: typeof asking) => {
    setAsking(action);
    setEmail("");
    setError(null);
    setDone(null);
  };
  const confirm = async (action: AdminAction) => {
    if (!(await run(action))) return;
    if (action.action === "user.delete") return router.push("/admin/accounts");
    ask(null);
    setDone(EXPLAIN[action.action as Simple].done);
  };
  const options: Simple[] = [person.suspended ? "user.restore" : "user.suspend", person.isAdmin ? "user.demote" : "user.promote", "user.sign-out"];

  return (
    <section className="panel p-5">
      <h2 className="text-xl">Manage account</h2>
      <p role="status" className={done ? "mt-2 font-semibold text-good" : ""}>
        {done}
      </p>
      {asking === null ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {options.map((o) => (
            <button key={o} type="button" className="btn" onClick={() => ask(o)}>
              {EXPLAIN[o].label}
            </button>
          ))}
          <button type="button" className="btn text-bad" onClick={() => ask("user.delete")}>
            Delete account
          </button>
        </div>
      ) : (
        <form
          className="mt-3 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void confirm(asking === "user.delete" ? { action: asking, id: person.id, email } : { action: asking, id: person.id });
          }}
        >
          {asking === "user.delete" ? (
            <>
              <p>
                This deletes {person.name}’s account, progress and every answer. <strong>It cannot be undone.</strong>
              </p>
              <label className="block font-semibold">
                Type {person.email} to confirm
                <input className="field mt-1 max-w-md font-normal" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" />
              </label>
            </>
          ) : (
            <p>{EXPLAIN[asking].text}</p>
          )}
          <FormError>{error}</FormError>
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              className="btn btn-primary"
              disabled={busy || (asking === "user.delete" && email.trim().toLowerCase() !== person.email)}
            >
              {asking === "user.delete" ? "Delete permanently" : EXPLAIN[asking].label}
            </button>
            <button type="button" className="btn" disabled={busy} onClick={() => ask(null)}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
