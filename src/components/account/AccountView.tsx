"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { SavingNotice } from "@/components/progress/SavingNotice";
import { authClient } from "@/lib/auth-client";
import { progressStore, useIsClient, useOwner } from "@/lib/progress-store";

export function AccountView() {
  const router = useRouter();
  const ready = useIsClient();
  const owner = useOwner();
  const { data } = authClient.useSession();
  const [busy, setBusy] = useState(false);
  const [unsent, setUnsent] = useState(false);
  const [error, setError] = useState(false);

  if (!ready) return <p>Loading your account…</p>;
  if (!owner) {
    return (
      <>
        <h1 className="text-3xl">You are signed out</h1>
        <p className="mt-3 text-muted">Sign in to see your account.</p>
        <Link href="/sign-in" className="btn btn-primary mt-6">
          Sign in
        </Link>
      </>
    );
  }

  const signOut = async (evenIfUnsent: boolean) => {
    setBusy(true);
    setError(false);
    if (!evenIfUnsent) {
      await progressStore.sync();
      if (progressStore.pendingCount() > 0) {
        setUnsent(true);
        setBusy(false);
        return;
      }
    }
    const result = await authClient.signOut().catch(() => ({ error: true }));
    if (result.error) {
      setError(true);
      setBusy(false);
      return;
    }
    progressStore.forgetAccount();
    router.push("/");
  };

  return (
    <div className="max-w-xl">
      <h1 className="text-3xl">Your account</h1>
      <SavingNotice />
      {data && (
        <dl className="panel mt-6 space-y-3 p-6">
          <div>
            <dt className="text-muted">Name</dt>
            <dd className="break-words font-semibold">{data.user.name}</dd>
          </div>
          <div>
            <dt className="text-muted">Email</dt>
            <dd className="break-words font-semibold">{data.user.email}</dd>
          </div>
        </dl>
      )}
      {error && (
        <p role="alert" className="mt-5 border-l-4 border-bad pl-4">
          <strong>You are still signed in.</strong> The server could not be reached. Try again when you are back online.
        </p>
      )}
      {unsent ? (
        <div role="alert" className="mt-6 border-l-4 border-bad pl-4">
          <p>
            <strong>Some of your latest progress has not been uploaded.</strong> Signing out now will delete it.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" disabled={busy} onClick={() => setUnsent(false)}>
              Stay signed in
            </button>
            <button type="button" className="btn" disabled={busy} onClick={() => signOut(true)}>
              Sign out and delete it
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="btn mt-6" disabled={busy} onClick={() => signOut(false)}>
          Sign out
        </button>
      )}
      <p className="mt-3 text-muted">Signing out also removes your progress from this browser. Your account keeps it.</p>
    </div>
  );
}
