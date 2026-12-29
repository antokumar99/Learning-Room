import type { Metadata } from "next";
import { percent } from "@/components/ui/figures";
import { LESSONS } from "@/content/catalogue";
import { correctAnswerText } from "@/engine/evaluation/evaluate";
import { VARIANTS, needsReview, questionStats, type QuestionStats } from "@/lib/server/analytics";
import { getDb } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/require-admin";
import { MARKS } from "@/types/question";

export const metadata: Metadata = { title: "Questions" };

export default async function QuestionsPage() {
  await requireAdmin();
  const stats = await questionStats(await getDb());
  const review = stats.filter(needsReview);
  return (
    <>
      <header>
        <h1 className="text-3xl">Questions</h1>
        <p className="mt-2 max-w-prose text-muted">
          “Right first time” is the share of students whose first answer was correct. Under 40%, from at least five students, a question is
          marked for review: it may be unclear, or the topic may need more teaching.
        </p>
      </header>
      {review.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl">For review</h2>
          <List stats={review} />
        </section>
      )}
      {VARIANTS.map(({ key, lesson, variant }) => (
        <section key={key}>
          <h2 className="mb-3 text-xl">
            {variant.title} <span className="font-sans text-base font-normal text-muted">{LESSONS.length > 1 && lesson.title}</span>
          </h2>
          <List stats={stats.filter((s) => s.question.topicId === lesson.topicId && s.question.variantId === variant.id)} />
        </section>
      ))}
    </>
  );
}

function List({ stats }: { stats: readonly QuestionStats[] }) {
  return (
    <ul className="panel divide-y divide-line">
      {stats.map((s) => (
        <li key={s.question.id}>
          <details>
            <summary className="flex cursor-pointer flex-wrap items-baseline gap-x-6 gap-y-1 p-4 hover:bg-sunken">
              <span className="min-w-0 flex-[1_1_20rem] font-semibold">{s.question.text}</span>
              <span className="whitespace-nowrap text-sm">
                {s.firstTry === null ? (
                  <span className="text-muted">No answers yet</span>
                ) : (
                  <>
                    <strong>{percent(s.firstTry)}</strong> right first time, {s.students} {s.students === 1 ? "student" : "students"}
                    {needsReview(s) && <span className="font-semibold text-bad"> ! Review</span>}
                  </>
                )}
              </span>
            </summary>
            <dl className="grid gap-x-6 gap-y-2 px-4 pb-5 pt-1 sm:grid-cols-[10rem_1fr]">
              <dt className="text-muted">Correct answer</dt>
              <dd>{correctAnswerText(s.question)}</dd>
              <dt className="text-muted">Explanation</dt>
              <dd>{s.question.explanation}</dd>
              <dt className="text-muted">Level</dt>
              <dd>
                {s.question.difficulty[0]!.toUpperCase() + s.question.difficulty.slice(1)}, {MARKS[s.question.difficulty]}{" "}
                {MARKS[s.question.difficulty] === 1 ? "mark" : "marks"}
              </dd>
              <dt className="text-muted">All answers</dt>
              <dd>{s.answers}</dd>
              <dt className="text-muted">Common wrong answers</dt>
              <dd>
                {s.commonWrong.length === 0 ? (
                  "None yet"
                ) : (
                  <ul>
                    {s.commonWrong.map((w) => (
                      <li key={w.answer} className="break-words">
                        {w.answer} <span className="text-muted">({w.count})</span>
                      </li>
                    ))}
                  </ul>
                )}
              </dd>
            </dl>
          </details>
        </li>
      ))}
    </ul>
  );
}
