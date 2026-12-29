import { recommend, type Stage, type VariantStatus } from "@/lib/progress";
import { useProgress } from "@/lib/progress-store";
import type { Lesson, LessonVariant } from "@/types/lesson";

interface Props {
  lesson: Lesson;
  variant: LessonVariant;
  statuses: readonly VariantStatus[];
  onOpen: (next: { variant?: string; stage?: Stage }) => void;
}

export function ReviewPanel({ lesson, variant, statuses, onOpen }: Props) {
  const { attempts } = useProgress();
  const mine = attempts.filter((a) => a.topicId === lesson.topicId && a.variantId === variant.id);
  // Only questions whose latest attempt is still wrong.
  const wrong = [...new Map(mine.map((a) => [a.questionId, a])).values()].filter((a) => !a.correct);
  const showStable = lesson.variants.some((v) => v.complexity.stable !== undefined);
  const next = recommend(statuses, lesson.requiredAccuracy);

  return (
    <div className="space-y-9">
      <p className="max-w-prose text-xl">{variant.summary}</p>

      <section>
        <h3 className="text-xl">Still to fix</h3>
        {wrong.length === 0 ? (
          <p className="mt-2 text-muted">
            {mine.length === 0 ? "Answer some practice questions and any mistakes will be listed here." : "No open mistakes. Every latest answer is correct."}
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {wrong.map((a) => (
              <li key={a.id} className="panel p-4">
                <p className="font-semibold">{a.questionText}</p>
                <p className="mt-1">You answered: {a.submitted}</p>
                <p className="mt-1 text-muted">{a.feedback}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h3 className="text-xl">Next step</h3>
        {next ? (
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <button type="button" className="btn btn-primary" onClick={() => onOpen({ variant: next.variantId, stage: next.stage })}>
              {next.title}
            </button>
            <span className="text-muted">{next.reason}</span>
          </div>
        ) : (
          <p className="mt-2">You have completed this topic.</p>
        )}
      </section>

      <section>
        <h3 className="text-xl">Side by side</h3>
        <div className="panel mt-3 overflow-x-auto">
          <table className="w-full min-w-[36rem] text-left">
            <thead className="bg-sunken">
              <tr>
                {["Algorithm", "Best", "Average", "Worst", "Memory", ...(showStable ? ["Stable"] : [])].map((h) => (
                  <th key={h} scope="col" className="px-4 py-2">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {lesson.variants.map((v) => (
                <tr key={v.id} className={`border-t border-line ${v.id === variant.id ? "bg-marker/25 dark:bg-marker/15" : ""}`}>
                  <th scope="row" className="px-4 py-2">
                    {v.title}
                  </th>
                  {[v.complexity.best, v.complexity.average, v.complexity.worst, v.complexity.memory, ...(showStable ? [v.complexity.stable ? "Yes" : "No"] : [])].map((x, i) => (
                    <td key={i} className="whitespace-nowrap px-4 py-2 font-mono">
                      {x}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
