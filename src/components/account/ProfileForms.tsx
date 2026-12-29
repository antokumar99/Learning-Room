"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { MAX_PASSWORD, MIN_PASSWORD, explainAuthError } from "@/lib/auth-errors";
import { FormError } from "./FormError";

type Outcome = { error: { status: number; code?: string | undefined } | null };

/** Runs one account change and reports how it went. */
function useChange(success: string) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const run = async (change: () => Promise<Outcome>) => {
    setBusy(true);
    setError(null);
    setDone(false);
    const { error } = await change().catch((): Outcome => ({ error: { status: 0 } }));
    setBusy(false);
    if (error) setError(explainAuthError(error));
    else setDone(true);
    return !error;
  };
  const message = (
    <>
      <FormError>{error}</FormError>
      <p role="status" className="font-semibold text-good empty:hidden">
        {done ? success : ""}
      </p>
    </>
  );
  return { run, busy, setError, message };
}

export function NameForm({ current }: { current: string }) {
  const { run, busy, setError, message } = useChange("Your name is changed.");
  return (
    <form
      noValidate
      className="panel space-y-4 p-6"
      onSubmit={(e) => {
        e.preventDefault();
        const name = String(new FormData(e.currentTarget).get("name") ?? "").trim();
        if (!name) return setError("Enter your name.");
        void run(() => authClient.updateUser({ name }));
      }}
    >
      <h2 className="text-xl">Your name</h2>
      <label className="block font-semibold">
        Name
        <input name="name" className="field mt-1 font-normal" defaultValue={current} autoComplete="name" maxLength={80} />
      </label>
      {message}
      <button type="submit" className="btn" disabled={busy}>
        Save name
      </button>
    </form>
  );
}

export function PasswordForm() {
  const { run, busy, setError, message } = useChange("Your password is changed. Your other devices are signed out.");
  return (
    <form
      method="post"
      noValidate
      className="panel space-y-4 p-6"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const data = new FormData(form);
        const currentPassword = String(data.get("current") ?? "");
        const newPassword = String(data.get("new") ?? "");
        if (!currentPassword) return setError("Enter your current password.");
        if (newPassword.length < MIN_PASSWORD) return setError(explainAuthError({ status: 400, code: "PASSWORD_TOO_SHORT" }));
        if (await run(() => authClient.changePassword({ currentPassword, newPassword, revokeOtherSessions: true }))) form.reset();
      }}
    >
      <h2 className="text-xl">Change password</h2>
      <label className="block font-semibold">
        Current password
        <input name="current" type="password" className="field mt-1 font-normal" autoComplete="current-password" maxLength={MAX_PASSWORD} />
      </label>
      <label className="block font-semibold">
        New password
        <input
          name="new"
          type="password"
          className="field mt-1 font-normal"
          autoComplete="new-password"
          maxLength={MAX_PASSWORD}
          aria-describedby="new-password-help"
        />
      </label>
      <p id="new-password-help" className="text-sm text-muted">
        At least {MIN_PASSWORD} characters.
      </p>
      {message}
      <button type="submit" className="btn" disabled={busy}>
        Change password
      </button>
    </form>
  );
}
