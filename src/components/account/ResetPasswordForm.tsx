"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { authClient } from "@/lib/auth-client";
import { MAX_PASSWORD, MIN_PASSWORD, explainAuthError } from "@/lib/auth-errors";
import { FormError } from "./FormError";

const onHashChange = (listener: () => void) => {
  window.addEventListener("hashchange", listener);
  return () => window.removeEventListener("hashchange", listener);
};
/** The token travels after the #, which browsers never send to a server or to other sites. */
const readToken = () => new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "";

export function ResetPasswordForm() {
  const token = useSyncExternalStore(onHashChange, readToken, () => null);
  const [state, setState] = useState<"form" | "expired" | "done">("form");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (token === null) return <p>Loading…</p>;

  if (state === "done") {
    return (
      <div className="mx-auto max-w-md" role="status">
        <h1 className="text-3xl">Your password is changed</h1>
        <p className="mt-3">Every device has been signed out. Sign in with the new password.</p>
        <Link href="/sign-in" className="btn btn-primary mt-6">
          Sign in
        </Link>
      </div>
    );
  }

  if (!token || state === "expired") {
    return (
      <div className="mx-auto max-w-md" role="alert">
        <h1 className="text-3xl">This link does not work</h1>
        <p className="mt-3">
          {token ? explainAuthError({ status: 400, code: "INVALID_TOKEN" }) : "Part of the link is missing. Open it straight from the email, or ask for a new one."}
        </p>
        <Link href="/forgot-password" className="btn btn-primary mt-6">
          Get a new link
        </Link>
      </div>
    );
  }

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const newPassword = String(new FormData(e.currentTarget).get("password") ?? "");
    if (newPassword.length < MIN_PASSWORD) return setError(explainAuthError({ status: 400, code: "PASSWORD_TOO_SHORT" }));
    setBusy(true);
    setError(null);
    const result = await authClient
      .resetPassword({ newPassword, token })
      .catch(() => ({ error: { status: 0, code: undefined } }));
    setBusy(false);
    if (!result.error) setState("done");
    else if (result.error.code === "INVALID_TOKEN") setState("expired");
    else setError(explainAuthError(result.error));
  };

  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-3xl">Choose a new password</h1>
      <form method="post" onSubmit={submit} noValidate className="panel mt-6 space-y-5 p-6">
        <div>
          <label className="block font-semibold">
            New password
            <input
              name="password"
              type="password"
              className="field mt-1 font-normal"
              autoComplete="new-password"
              maxLength={MAX_PASSWORD}
              aria-describedby="password-help"
            />
          </label>
          <p id="password-help" className="mt-1 text-sm text-muted">
            At least {MIN_PASSWORD} characters.
          </p>
        </div>
        <FormError>{error}</FormError>
        <button type="submit" className="btn btn-primary w-full" disabled={busy}>
          {busy ? "One moment…" : "Change password"}
        </button>
      </form>
    </div>
  );
}
