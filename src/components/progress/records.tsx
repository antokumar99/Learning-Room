import Link from "next/link";
import { LocalTime } from "@/components/ui/LocalTime";
import { Table, percent } from "@/components/ui/figures";
import { roomHref, type Attempt, type VariantStatus } from "@/lib/progress";
import type { Lesson } from "@/types/lesson";

export function LessonRecord({ lesson, statuses, link }: { lesson: Lesson; statuses: readonly VariantStatus[]; link: boolean }) {
  return (
    <section>
      <h2 className="text-xl">{lesson.title}</h2>
      <p className="mb-3 mt-1 text-muted">
        {statuses.filter((s) => s.complete).length} of {statuses.length} complete
      </p>
      <Table head={["Lesson", "Read", "Simulated", "Questions right", "Attempts", "Accuracy"]}>
        {statuses.map((s) => (
          <tr key={s.variantId}>
            <th scope="row">
              {link ? (
                <Link href={roomHref(lesson, s.variantId, "review")} className="link">
                  {s.title}
                </Link>
              ) : (
                s.title
              )}
              {s.complete && <span className="ml-2 text-good">✓ Complete</span>}
            </th>
            <td>{s.read ? "Yes" : "Not yet"}</td>
            <td>{s.explored ? "Yes" : "Not yet"}</td>
            <td>
              {s.bankCorrect} of {s.bankTotal}
            </td>
            <td>{s.attempts}</td>
            <td>{percent(s.accuracy)}</td>
          </tr>
        ))}
      </Table>
    </section>
  );
}

const SHOWN = 20;

export function AttemptList({ attempts, empty }: { attempts: readonly Attempt[]; empty: string }) {
  const recent = attempts.slice(-SHOWN).reverse();
  return (
    <section>
      <h2 className="text-xl">Attempts</h2>
      {recent.length === 0 ? (
        <p className="mt-2 text-muted">{empty}</p>
      ) : (
        <>
          {attempts.length > SHOWN && (
            <p className="mt-1 text-muted">
              The latest {SHOWN} of {attempts.length}.
            </p>
          )}
          <ol className="mt-3 divide-y divide-line border-y border-line" aria-label="Attempts">
            {recent.map((a) => (
              <li key={a.id} className="break-inside-avoid py-3">
                <p className="font-semibold">{a.questionText}</p>
                <p className="break-words">
                  <span className={`font-semibold ${a.correct ? "text-good" : "text-bad"}`}>{a.correct ? "Correct" : "Incorrect"}</span>:{" "}
                  {a.submitted}
                </p>
                <p className="text-sm text-muted">
                  {a.score} of {a.marks} {a.marks === 1 ? "mark" : "marks"}, attempt {a.attemptNumber}
                  {a.hintsUsed > 0 && `, ${a.hintsUsed} ${a.hintsUsed === 1 ? "hint" : "hints"} used`}, <LocalTime at={a.at} />
                </p>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
