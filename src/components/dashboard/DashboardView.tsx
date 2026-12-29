"use client";

import Link from "next/link";
import { SavingNotice } from "@/components/progress/SavingNotice";
import { useLessonProgress } from "@/components/progress/useLessonProgress";
import { LocalTime } from "@/components/ui/LocalTime";
import { ActivityChart, Meter, StateLabel, Stats, Table, percent } from "@/components/ui/figures";
import { LESSONS } from "@/content/catalogue";
import { assignmentScope, assignmentTitle, stateFor, type Assignment } from "@/lib/assignments";
import { authClient } from "@/lib/auth-client";
import { roomHref, type Attempt, type Progress } from "@/lib/progress";
import { useIsClient, useOwner } from "@/lib/progress-store";
import { useNotices } from "./useNotices";

const DAYS = 14;
const TO_REVISE = 5;

const pad = (n: number) => String(n).padStart(2, "0");
const localDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function activity(attempts: readonly Attempt[]) {
  const counts = new Map<string, number>();
  for (const a of attempts) {
    const day = localDay(new Date(a.at));
    counts.set(day, (counts.get(day) ?? 0) + 1);
  }
  const today = new Date();
  return Array.from({ length: DAYS }, (_, i) => {
    const day = localDay(new Date(today.getFullYear(), today.getMonth(), today.getDate() - (DAYS - 1 - i)));
    return { day, count: counts.get(day) ?? 0 };
  });
}

export function DashboardView() {
  const ready = useIsClient();
  const signedIn = useOwner() !== null;
  const { data } = authClient.useSession();
  const { progress, lessons, next } = useLessonProgress();
  const notices = useNotices();
  if (!ready) return <p>Loading your dashboard…</p>;

  const all = lessons.flatMap((l) => l.statuses);
  const sum = (pick: (s: (typeof all)[number]) => number) => all.reduce((n, s) => n + pick(s), 0);
  const { attempts } = progress;
  const days = activity(attempts);
  const latest = [...new Map(attempts.filter((a) => a.source === "bank").map((a) => [a.questionId, a])).values()];
  const wrong = latest.filter((a) => !a.correct).reverse();

  return (
    <div className="space-y-9">
      <header>
        <h1 className="text-3xl">{signedIn && data ? `Welcome, ${data.user.name}` : "Your dashboard"}</h1>
        {signedIn ? (
          <p className="mt-2 text-muted">Saved to your account.</p>
        ) : (
          <p className="mt-2 text-muted">
            This shows the progress saved in this browser.{" "}
            <Link href="/sign-in" className="link text-ink">
              Sign in
            </Link>{" "}
            to see assignments and keep your progress on every device.
          </p>
        )}
        <SavingNotice />
      </header>

      <section className="panel border-l-4 border-l-marker p-5 sm:p-6">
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

      <Stats
        items={[
          { label: "Lessons completed", value: `${sum((s) => (s.complete ? 1 : 0))} of ${all.length}` },
          { label: "Questions right", value: `${sum((s) => s.bankCorrect)} of ${sum((s) => s.bankTotal)}`, note: "By your latest answers" },
          {
            label: "Accuracy",
            value: attempts.length ? percent(attempts.filter((a) => a.correct).length / attempts.length) : "–",
            note: `${attempts.length} ${attempts.length === 1 ? "answer" : "answers"} in all`,
          },
          { label: "Study days", value: `${days.filter((d) => d.count > 0).length} of ${DAYS}`, note: "Days with an answer" },
        ]}
      />

      {signedIn && (
        <section>
          <h2 className="mb-3 text-xl">Assignments</h2>
          {notices.status === "ready" ? (
            <AssignmentTable assignments={notices.notices.assignments} progress={progress} />
          ) : (
            <p className="text-muted">
              {notices.status === "loading" ? "Loading assignments…" : "Assignments could not be loaded. Reload the page to try again."}
            </p>
          )}
        </section>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-9 lg:grid-cols-2 lg:gap-6">
        <section>
          <h2 className="mb-3 text-xl">Topics</h2>
          <ul className="panel divide-y divide-line">
            {lessons.map(({ lesson, statuses }) => {
              const done = statuses.filter((s) => s.complete).length;
              return (
                <li key={lesson.topicId} className="p-5">
                  <div className="flex flex-wrap justify-between gap-x-4">
                    <Link href={`/subjects/${lesson.subjectId}/${lesson.topicId}`} className="link">
                      {lesson.title}
                    </Link>
                    <span className="text-muted">
                      {done} of {statuses.length} complete
                    </span>
                  </div>
                  <div className="mt-3">
                    <Meter part={done} whole={statuses.length} />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <section>
          <h2 className="mb-3 text-xl">Activity</h2>
          <div className="panel p-5">
            <ActivityChart days={days} caption={`Questions answered each day, last ${DAYS} days`} />
          </div>
        </section>

        <section>
          <h2 className="mb-3 text-xl">To revise</h2>
          {wrong.length === 0 ? (
            <p className="text-muted">
              {latest.length === 0 ? "Questions you get wrong will be collected here." : "Nothing to revise. Every latest answer is right."}
            </p>
          ) : (
            <>
              <ul className="panel divide-y divide-line">
                {wrong.slice(0, TO_REVISE).map((a) => {
                  const lesson = LESSONS.find((l) => l.topicId === a.topicId);
                  const title = lesson?.variants.find((v) => v.id === a.variantId)?.title;
                  return (
                    <li key={a.id} className="p-4">
                      <p>{a.questionText}</p>
                      {lesson && title && (
                        <Link href={roomHref(lesson, a.variantId, "review")} className="link mt-1 inline-block">
                          Review {title.toLowerCase()}
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ul>
              {wrong.length > TO_REVISE && <p className="mt-2 text-muted">And {wrong.length - TO_REVISE} more.</p>}
            </>
          )}
        </section>

        {signedIn && (
          <section>
            <h2 className="mb-3 text-xl">Announcements</h2>
            {notices.status === "ready" && notices.notices.announcements.length > 0 ? (
              <ul className="panel divide-y divide-line">
                {notices.notices.announcements.map((n) => (
                  <li key={n.id} className="p-4">
                    <h3 className="break-words">{n.title}</h3>
                    <p className="text-sm text-muted">
                      <LocalTime at={n.createdAt} dateOnly />
                    </p>
                    <p className="mt-2 whitespace-pre-line break-words">{n.body}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted">
                {notices.status === "ready" ? "Nothing has been posted yet." : notices.status === "loading" ? "Loading announcements…" : "Announcements could not be loaded."}
              </p>
            )}
          </section>
        )}
      </div>
    </div>
  );
}

const ORDER = { overdue: 0, open: 1, late: 2, "on-time": 2 } as const;

function AssignmentTable({ assignments, progress }: { assignments: readonly Assignment[]; progress: Progress }) {
  const now = new Date().toISOString();
  const rows = assignments
    .flatMap((a) => {
      const scope = assignmentScope(a);
      return scope ? [{ ...a, scope, state: stateFor(progress, a, now) }] : [];
    })
    .sort((a, b) => ORDER[a.state] - ORDER[b.state] || a.dueAt.localeCompare(b.dueAt));
  if (rows.length === 0) return <p className="text-muted">No assignments have been set.</p>;
  return (
    <Table head={["Assignment", "Status", "Due"]} minWidth="30rem">
      {rows.map((a) => (
        <tr key={a.id}>
          <th scope="row">
            <Link href={roomHref(a.scope.lesson, a.scope.variants[0]!.id, "learn")} className="link">
              {assignmentTitle(a)}
            </Link>
            {a.instructions && <p className="mt-1 max-w-prose whitespace-pre-line break-words font-normal text-muted">{a.instructions}</p>}
          </th>
          <td>
            <StateLabel state={a.state} />
          </td>
          <td>
            <LocalTime at={a.dueAt} />
          </td>
        </tr>
      ))}
    </Table>
  );
}
