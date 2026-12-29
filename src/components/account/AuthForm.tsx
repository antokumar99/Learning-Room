"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { MAX_PASSWORD, MIN_PASSWORD, explainAuthError } from "@/lib/auth-errors";
import { useIsClient } from "@/lib/progress-store";
import { FormError } from "./FormError";

export function AuthForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  const router = useRouter();
  const ready = useIsClient();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const signUp = mode === "sign-up";

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "");
    const email = text("email").trim();
    const password = text("password");
    const name = text("name").trim();
    if (signUp && !name) return setError("Enter your name.");
    if (!email || !password) return setError("Enter your email and password.");
    if (signUp && password.length < MIN_PASSWORD) return setError(explainAuthError({ status: 400, code: "PASSWORD_TOO_SHORT" }));

    setBusy(true);
    setError(null);
    const result = await (signUp
      ? authClient.signUp.email({ name, email, password })
      : authClient.signIn.email({ email, password })
    ).catch(() => ({ error: { status: 0 } }));
    if (result.error) {
      setError(explainAuthError(result.error));
      setBusy(false);
      return;
    }
    router.push("/dashboard");
  };

  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-3xl">{signUp ? "Create an account" : "Sign in"}</h1>
      <p className="mt-2 text-muted">
        {signUp ? "Your progress will follow you to any device." : "Pick up your progress from any device."}
      </p>
      {/* method=post keeps the password out of the address bar if the form is sent before the page is ready. */}
      <form method="post" onSubmit={submit} noValidate className="panel mt-6 space-y-5 p-6">
        {signUp && (
          <label className="block font-semibold">
            Name
            <input name="name" className="field mt-1 font-normal" autoComplete="name" maxLength={80} />
          </label>
        )}
        <label className="block font-semibold">
          Email
          <input name="email" type="email" className="field mt-1 font-normal" autoComplete="email" maxLength={254} />
        </label>
        <div>
          <label className="block font-semibold">
            Password
            <input
              name="password"
              type="password"
              className="field mt-1 font-normal"
              autoComplete={signUp ? "new-password" : "current-password"}
              maxLength={MAX_PASSWORD}
              aria-describedby={signUp ? "password-help" : undefined}
            />
          </label>
          {signUp && (
            <p id="password-help" className="mt-1 text-sm text-muted">
              At least {MIN_PASSWORD} characters.
            </p>
          )}
          {!signUp && (
            <p className="mt-2">
              <Link href="/forgot-password" className="link">
                Forgot your password?
              </Link>
            </p>
          )}
        </div>
        <FormError>{error}</FormError>
        <button type="submit" className="btn btn-primary w-full" disabled={busy || !ready}>
          {busy ? "One moment…" : signUp ? "Create account" : "Sign in"}
        </button>
      </form>
      <p className="mt-5">
        {signUp ? "Already have an account? " : "New here? "}
        <Link href={signUp ? "/sign-in" : "/sign-up"} className="link">
          {signUp ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </div>
  );
}
