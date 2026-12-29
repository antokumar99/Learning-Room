"use client";

import Link from "next/link";
import { LocalTime } from "@/components/ui/LocalTime";
import { authClient } from "@/lib/auth-client";
import { useIsClient, useOwner } from "@/lib/progress-store";
import { AttemptList, LessonRecord } from "./records";
import { SavingNotice } from "./SavingNotice";
import { useLessonProgress } from "./useLessonProgress";

/** The full record. The dashboard shows what matters today; this shows everything. */
export function ProgressView() {
  const ready = useIsClient();
  const signedIn = useOwner() !== null;
  const { data } = authClient.useSession();
  const { progress, lessons } = useLessonProgress();
  if (!ready) return <p>Loading your progress…</p>;

  return (
    <div className="space-y-10">
      <header>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <h1 className="text-3xl">Your progress</h1>
          <button type="button" className="btn print:hidden" onClick={() => window.print()}>
            Print record
          </button>
        </div>
        <p className="mt-2 hidden print:block">
          CSE Learning Room{data && `: ${data.user.name}`}. Printed <LocalTime at={new Date().toISOString()} />.
        </p>
        <div className="print:hidden">
          {signedIn ? (
            <p className="mt-2 text-muted">Saved to your account.</p>
          ) : (
            <p className="mt-2 text-muted">
              Saved in this browser only.{" "}
              <Link href="/sign-up" className="link text-ink">
                Create an account
              </Link>{" "}
              to use it on other devices.
            </p>
          )}
          <SavingNotice />
        </div>
        <p className="mt-4 max-w-prose text-muted">
          To complete a lesson, read it, run a simulation to the end, and get at least 70% of its questions right.
        </p>
      </header>

      {lessons.map(({ lesson, statuses }) => (
        <LessonRecord key={lesson.topicId} lesson={lesson} statuses={statuses} link />
      ))}
      <AttemptList attempts={progress.attempts} empty="Your answers will be listed here once you start practising." />
    </div>
  );
}
