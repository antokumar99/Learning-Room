"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { PracticePanel } from "@/components/practice/PracticePanel";
import { SavingNotice } from "@/components/progress/SavingNotice";
import { lessonStatus, markStage, variantKey, type Stage } from "@/lib/progress";
import { progressStore, useProgress } from "@/lib/progress-store";
import { questionsFor } from "@/content/lookup";
import { generateQuestion } from "@/modules/generators";
import { MODULES } from "@/modules/registry";
import type { Lesson } from "@/types/lesson";
import { LearnPanel } from "./LearnPanel";
import { ReviewPanel } from "./ReviewPanel";

const STAGES: readonly { id: Stage; label: string }[] = [
  { id: "learn", label: "Learn" },
  { id: "explore", label: "Explore" },
  { id: "practice", label: "Practice" },
  { id: "review", label: "Review" },
];

export function LearningRoom({ lesson }: { lesson: Lesson }) {
  const params = useSearchParams();
  const progress = useProgress();
  const mod = MODULES[lesson.visualization];
  const questions = questionsFor(lesson.topicId);

  const variant = lesson.variants.find((v) => v.id === params.get("variant")) ?? lesson.variants[0]!;
  const stage = STAGES.find((s) => s.id === params.get("stage"))?.id ?? "learn";
  const statuses = lessonStatus(progress, lesson, questions);
  const status = statuses.find((s) => s.variantId === variant.id)!;
  const done: Record<Stage, boolean> = {
    learn: status.read,
    explore: status.explored,
    practice: status.practised,
    review: false,
  };

  const open = (next: { variant?: string; stage?: Stage }) => {
    const query = new URLSearchParams({ variant: next.variant ?? variant.id, stage: next.stage ?? stage });
    window.history.pushState(null, "", `?${query}`);
  };
  const mark = (which: "read" | "explored") =>
    progressStore.update((p) => markStage(p, which, variantKey(lesson.topicId, variant.id), new Date().toISOString()));

  return (
    <>
      <Link href={`/subjects/${lesson.subjectId}`} className="link">
        All topics
      </Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-3xl">{lesson.title}</h1>
        <label className="flex items-center gap-2 font-semibold">
          Lesson
          <select className="field w-auto" value={variant.id} onChange={(e) => open({ variant: e.target.value })}>
            {lesson.variants.map((v) => (
              <option key={v.id} value={v.id}>
                {v.title}
              </option>
            ))}
          </select>
        </label>
      </div>
      <SavingNotice />

      <nav aria-label="Learning stages" className="mt-5 flex overflow-x-auto border-b-2 border-line">
        {STAGES.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-current={s.id === stage ? "step" : undefined}
            onClick={() => open({ stage: s.id })}
            className="min-h-12 cursor-pointer whitespace-nowrap border-b-4 border-transparent px-3 font-semibold text-muted hover:text-ink aria-[current]:border-marker aria-[current]:text-ink sm:px-5"
          >
            {s.label}
            {done[s.id] && (
              <span className="ml-1.5 text-good">
                <span aria-hidden>✓</span>
                <span className="sr-only">done</span>
              </span>
            )}
          </button>
        ))}
      </nav>

      <div className="pt-7">
        <h2 className="mb-5 text-2xl">
          {variant.title}
          <span className="sr-only">: {stage}</span>
        </h2>
        {stage === "learn" && (
          <LearnPanel
            lesson={lesson}
            variant={variant}
            pseudocode={mod.pseudocode(variant.id)}
            onContinue={() => {
              mark("read");
              open({ stage: "explore" });
            }}
          />
        )}
        {/* These two stay mounted so the student's array and answers survive a look at another stage. */}
        <div hidden={stage !== "explore"}>
          <mod.Explorer variantId={variant.id} active={stage === "explore"} onFinish={() => mark("explored")} />
        </div>
        <div hidden={stage !== "practice"}>
          <PracticePanel
            key={variant.id}
            variant={variant}
            questions={questions.filter((q) => q.variantId === variant.id)}
            generate={(seed) => generateQuestion(variant.id, seed)}
          />
        </div>
        {stage === "review" && <ReviewPanel lesson={lesson} variant={variant} statuses={statuses} onOpen={open} />}
      </div>
    </>
  );
}
