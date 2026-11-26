"use client";

import Link from "next/link";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { explainAuthError } from "@/lib/auth-errors";
import { useIsClient } from "@/lib/progress-store";
import { FormError } from "./FormError";

export function ForgotPasswordForm() {
  const ready = useIsClient();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "").trim();
    if (!email) return setError("Enter your email.");
    setBusy(true);
    setError(null);
    const result = await authClient.requestPasswordReset({ email }).catch(() => ({ error: { status: 0 } }));
    setBusy(false);
    if (result.error) setError(explainAuthError(result.error));
    else setSentTo(email);
  };

  if (sentTo) {
    return (
      <div className="mx-auto max-w-md" role="status">
        <h1 className="text-3xl">Check your email</h1>
        {/* Deliberately the same whether or not the account exists, so this page cannot be used to look people up. */}
        <p className="mt-3">
          If <strong className="break-words">{sentTo}</strong> has an account, a link to choose a new password is on its way.
          It works for one hour.
        </p>
        <p className="mt-3 text-muted">Nothing after a few minutes? Look in your spam folder, and check the address.</p>
        <button type="button" className="btn mt-6" onClick={() => setSentTo(null)}>
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-3xl">Reset your password</h1>
      <p className="mt-2 text-muted">We’ll email you a link to choose a new one.</p>
      <form method="post" onSubmit={submit} noValidate className="panel mt-6 space-y-5 p-6">
        <label className="block font-semibold">
          Email
          <input name="email" type="email" className="field mt-1 font-normal" autoComplete="email" maxLength={254} />
        </label>
        <FormError>{error}</FormError>
        <button type="submit" className="btn btn-primary w-full" disabled={busy || !ready}>
          {busy ? "One moment…" : "Email me a link"}
        </button>
      </form>
      <p className="mt-5">
        <Link href="/sign-in" className="link">
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
