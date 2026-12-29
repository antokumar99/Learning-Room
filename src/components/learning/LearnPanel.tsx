import { factsOf } from "@/lib/lesson-facts";
import type { Lesson, LessonVariant } from "@/types/lesson";

interface Props {
  lesson: Lesson;
  variant: LessonVariant;
  pseudocode: readonly string[];
  onContinue: () => void;
}

export function LearnPanel({ lesson, variant, pseudocode, onContinue }: Props) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_21rem]">
      <article className="max-w-prose space-y-4 text-lg">
        <p className="text-xl font-semibold">{variant.idea}</p>
        {variant.theory.map((p) => (
          <p key={p}>{p}</p>
        ))}

        <h3 className="pt-4 text-xl">Worked example</h3>
        <p>
          Start with <span className="font-mono">{typeof variant.example.input === "string" ? variant.example.input : `[${variant.example.input.join(", ")}]`}</span>.
        </p>
        <ul className="space-y-2">
          {variant.example.steps.map((s) => (
            <li key={s} className="border-l-4 border-line pl-4">
              {s}
            </li>
          ))}
        </ul>

        <h3 className="pt-4 text-xl">Common mistakes</h3>
        <ul className="list-disc space-y-2 pl-6">
          {variant.commonMistakes.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>

        <h3 className="pt-4 text-xl">Further reading</h3>
        <ul className="space-y-2 text-base text-muted">
          {variant.references.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>

        <button type="button" className="btn btn-primary mt-4" onClick={onContinue}>
          I’ve read this, take me to the simulation
        </button>
      </article>

      <aside className="space-y-6">
        <section className="panel p-5">
          <h3>Pseudocode</h3>
          <pre className="mt-3 overflow-x-auto font-mono text-[13px] leading-6">{pseudocode.join("\n")}</pre>
        </section>
        <section className="panel p-5">
          <h3>{variant.complexity ? "Cost" : "At a glance"}</h3>
          <dl className="mt-2 space-y-1">
            {factsOf(variant).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4">
                <dt>{k}</dt>
                <dd className={`text-right font-bold ${variant.complexity ? "font-mono" : ""}`}>{v}</dd>
              </div>
            ))}
          </dl>
          {variant.complexity?.stable !== undefined && <p className="mt-3 text-sm text-muted">Stable means equal values keep their original order.</p>}
        </section>
        <section>
          <h3>By the end of this topic, you can</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {lesson.objectives.map((o) => (
              <li key={o}>{o}</li>
            ))}
          </ul>
          <h3 className="mt-5">Before you start</h3>
          <p className="mt-1">You should know: {lesson.prerequisites.join("; ").toLowerCase().replace("big o", "Big O")}.</p>
        </section>
      </aside>
    </div>
  );
}
