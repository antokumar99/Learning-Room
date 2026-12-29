"use client";

import Link from "next/link";
import { useIsClient, useOwner } from "@/lib/progress-store";
import { SavingNotice } from "./SavingNotice";
import { roomHref, useLessonProgress } from "./useLessonProgress";

const percent = (x: number | null) => (x === null ? "None yet" : `${Math.round(x * 100)}%`);
const SHOWN = 20;

export function ProgressView() {
  const ready = useIsClient();
  const signedIn = useOwner() !== null;
  const { progress, lessons, next } = useLessonProgress();
  if (!ready) return <p>Loading your progress…</p>;

  const recent = progress.attempts.slice(-SHOWN).reverse();

  return (
    <div className="space-y-10">
      <header>
        <h1 className="text-3xl">Your progress</h1>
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
      </header>

      <section className="panel p-6">
        <h2 className="text-xl">Next step</h2>
        {next ? (
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <Link href={roomHref(next.lesson, next.variantId, next.stage)} className="btn btn-primary">
              {next.title}
            </Link>
            <span className="text-muted">{next.reason}</span>
          </div>
        ) : (
          <p className="mt-2">You have completed every topic so far. More are on the way.</p>
        )}
      </section>

      <p className="max-w-prose text-muted">
        To complete an algorithm, read it, run a simulation to the end, and get at least 70% of its questions right.
      </p>

      {lessons.map(({ lesson, statuses }) => (
        <section key={lesson.topicId}>
          <h2 className="text-xl">{lesson.title}</h2>
          <p className="mt-1 text-muted">
            {statuses.filter((s) => s.complete).length} of {statuses.length} complete
          </p>
          <div className="panel mt-3 overflow-x-auto">
            <table className="w-full min-w-[40rem] text-left">
              <thead className="bg-sunken">
                <tr>
                  {["Algorithm", "Read", "Simulated", "Questions right", "Attempts", "Accuracy"].map((h) => (
                    <th key={h} scope="col" className="px-4 py-2">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {statuses.map((s) => (
                  <tr key={s.variantId} className="border-t border-line">
                    <th scope="row" className="px-4 py-3">
                      <Link href={roomHref(lesson, s.variantId, "review")} className="link">
                        {s.title}
                      </Link>
                      {s.complete && <span className="ml-2 text-good">✓ Complete</span>}
                    </th>
                    <td className="px-4 py-3">{s.read ? "Yes" : "Not yet"}</td>
                    <td className="px-4 py-3">{s.explored ? "Yes" : "Not yet"}</td>
                    <td className="px-4 py-3 tabular-nums">
                      {s.bankCorrect} of {s.bankTotal}
                    </td>
                    <td className="px-4 py-3 tabular-nums">{s.attempts}</td>
                    <td className="px-4 py-3 tabular-nums">{percent(s.accuracy)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}

      <section>
        <h2 className="text-xl">Attempts</h2>
        {recent.length === 0 ? (
          <p className="mt-2 text-muted">Your answers will be listed here once you start practising.</p>
        ) : (
          <>
            {progress.attempts.length > SHOWN && (
              <p className="mt-1 text-muted">
                The latest {SHOWN} of {progress.attempts.length}.
              </p>
            )}
            <ol className="mt-3 divide-y divide-line border-y border-line" aria-label="Attempts">
              {recent.map((a) => (
                <li key={a.id} className="py-3">
                  <p className="font-semibold">{a.questionText}</p>
                  <p>
                    <span className={`font-semibold ${a.correct ? "text-good" : "text-bad"}`}>{a.correct ? "Correct" : "Incorrect"}</span>
                    : {a.submitted}
                  </p>
                  <p className="text-sm text-muted">
                    {a.score} of {a.marks} {a.marks === 1 ? "mark" : "marks"}, attempt {a.attemptNumber}
                    {a.hintsUsed > 0 && `, ${a.hintsUsed} ${a.hintsUsed === 1 ? "hint" : "hints"} used`},{" "}
                    {new Date(a.at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
                  </p>
                </li>
              ))}
            </ol>
          </>
        )}
      </section>
    </div>
  );
}
