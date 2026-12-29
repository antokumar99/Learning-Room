"use client";

import { useState } from "react";
import { latestAttempt } from "@/lib/progress";
import { useProgress } from "@/lib/progress-store";
import type { LessonVariant } from "@/types/lesson";
import type { Question } from "@/types/question";
import { QuestionCard } from "./QuestionCard";

interface Props {
  variant: LessonVariant;
  questions: readonly Question[];
  generate: (seed: number) => Question;
}

export function PracticePanel({ variant, questions, generate }: Props) {
  const progress = useProgress();
  const [currentId, setCurrentId] = useState(questions[0]!.id);
  const [generated, setGenerated] = useState<Question | null>(null);

  const current = generated ?? questions.find((q) => q.id === currentId)!;
  const position = questions.findIndex((q) => q.id === currentId);
  const nextQuestion = questions[position + 1];
  const newTrace = () => setGenerated(generate(Math.floor(Math.random() * 2 ** 31)));

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[17rem_minmax(0,1fr)]">
      <nav aria-label="Questions">
        <ol className="flex gap-2 lg:flex-col">
          {questions.map((q, i) => {
            const latest = latestAttempt(progress, q.id);
            const state = !latest ? "Not answered" : latest.correct ? "Correct" : "Try again";
            return (
              <li key={q.id} className="flex-1">
                <button
                  type="button"
                  aria-current={current.id === q.id ? "true" : undefined}
                  aria-label={`Question ${i + 1}, ${q.difficulty}, ${state}`}
                  className="btn w-full justify-between px-3 aria-[current]:border-ink aria-[current]:bg-marker aria-[current]:text-marker-ink max-lg:justify-center"
                  onClick={() => {
                    setGenerated(null);
                    setCurrentId(q.id);
                  }}
                >
                  <span>
                    <span className="max-lg:hidden">Question </span>
                    {i + 1}
                    <span className="lg:hidden">{latest ? (latest.correct ? " ✓" : " ✗") : ""}</span>
                  </span>
                  <span className="text-sm font-normal max-lg:hidden">{state}</span>
                </button>
              </li>
            );
          })}
        </ol>
        <button type="button" className="btn mt-4 w-full" onClick={newTrace}>
          New tracing exercise
        </button>
        <p className="mt-2 text-sm text-muted">
          A fresh array each time, with the answer worked out by the same engine as the simulation.
        </p>
      </nav>

      <QuestionCard
        key={current.id}
        question={current}
        heading={generated ? `${variant.title} tracing exercise` : `Question ${position + 1} of ${questions.length}`}
        next={
          generated
            ? { label: "Another exercise", go: newTrace }
            : nextQuestion
              ? { label: "Next question", go: () => setCurrentId(nextQuestion.id) }
              : { label: "Try a tracing exercise", go: newTrace }
        }
      />
    </div>
  );
}
