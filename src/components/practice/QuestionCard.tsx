"use client";

import { useState } from "react";
import { correctAnswerText, evaluate, submittedText, type Evaluation } from "@/engine/evaluation/evaluate";
import { MAX_ANSWER_LENGTH } from "@/lib/api/sync";
import { addAttempt } from "@/lib/progress";
import { progressStore } from "@/lib/progress-store";
import { MARKS, type Question } from "@/types/question";

const INPUT_HELP = {
  numeric: "Enter a number.",
  text: "Enter a word or short phrase.",
  sequence: "Enter the numbers in order, separated by commas.",
} as const;

interface Props {
  question: Question;
  heading: string;
  next: { label: string; go: () => void };
}

export function QuestionCard({ question, heading, next }: Props) {
  const [raw, setRaw] = useState("");
  const [result, setResult] = useState<Evaluation | null>(null);
  const [hints, setHints] = useState(0);
  const [showSolution, setShowSolution] = useState(false);

  const marks = MARKS[question.difficulty];
  const solved = result?.status === "correct";
  const locked = solved || showSolution;
  const choices =
    question.type === "mcq"
      ? question.options
      : question.type === "boolean"
        ? [
            { id: "true", text: "True" },
            { id: "false", text: "False" },
          ]
        : null;

  const change = (value: string) => {
    setRaw(value);
    setResult(null);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (locked || result?.status === "incorrect") return;
    const evaluation = evaluate(question, raw);
    setResult(evaluation);
    if (evaluation.status === "invalid") return;
    const correct = evaluation.status === "correct";
    progressStore.update((p) =>
      addAttempt(p, {
        id: crypto.randomUUID(),
        topicId: question.topicId,
        variantId: question.variantId,
        questionId: question.id,
        questionText: question.text,
        source: question.source,
        submitted: submittedText(question, raw),
        correct,
        score: correct ? marks : 0,
        marks,
        hintsUsed: hints,
        feedback: correct ? question.explanation : evaluation.feedback,
        at: new Date().toISOString(),
      }),
    );
  };

  return (
    <form onSubmit={submit} noValidate className="panel p-5 sm:p-7" aria-label={heading}>
      <div className="flex flex-wrap justify-between gap-2 text-muted">
        <h3 className="font-semibold">{heading}</h3>
        <span>
          {question.difficulty[0]!.toUpperCase() + question.difficulty.slice(1)}, {marks} {marks === 1 ? "mark" : "marks"}
        </span>
      </div>
      <p id="question-text" className="mt-3 max-w-prose text-xl font-semibold">
        {question.text}
      </p>

      {choices ? (
        <fieldset disabled={locked} aria-labelledby="question-text" className="mt-5 space-y-2">
          {choices.map((o) => (
            <label
              key={o.id}
              className="flex min-h-12 cursor-pointer items-center gap-3 rounded-md border border-line px-4 py-2 has-checked:border-ink has-checked:bg-sunken has-disabled:cursor-default"
            >
              <input
                type="radio"
                name={question.id}
                value={o.id}
                checked={raw === o.id}
                onChange={() => change(o.id)}
                className="size-5 shrink-0 accent-ink"
              />
              {o.text}
            </label>
          ))}
        </fieldset>
      ) : (
        <label className="mt-5 block max-w-md">
          <span className="font-semibold">Your answer</span>
          <span className="block text-sm text-muted">{question.type in INPUT_HELP && INPUT_HELP[question.type as keyof typeof INPUT_HELP]}</span>
          <input
            className="field mt-2 font-mono"
            value={raw}
            onChange={(e) => change(e.target.value)}
            disabled={locked}
            autoComplete="off"
            maxLength={MAX_ANSWER_LENGTH}
            inputMode={question.type === "numeric" ? "decimal" : "text"}
          />
        </label>
      )}

      {hints > 0 && (
        <ol className="mt-5 space-y-2" aria-label="Hints">
          {question.hints.slice(0, hints).map((h, i) => (
            <li key={h} className="border-l-4 border-marker pl-4">
              <strong>Hint {i + 1}.</strong> {h}
            </li>
          ))}
        </ol>
      )}

      <div role="status" data-testid="result">
        {result && !showSolution && (
          <div className={`mt-5 border-l-4 pl-4 ${solved ? "border-good" : "border-bad"}`}>
            <p className={`text-lg font-bold ${solved ? "text-good" : "text-bad"}`}>
              {solved ? "Correct" : result.status === "invalid" ? "Not marked yet" : "Not correct yet"}
            </p>
            <p className="max-w-prose">{solved ? question.explanation : result.feedback}</p>
          </div>
        )}
        {showSolution && (
          <div className="mt-5 border-l-4 border-ink pl-4">
            <p className="text-lg font-bold">
              Answer: <span className={question.type === "sequence" ? "font-mono" : ""}>{correctAnswerText(question)}</span>
            </p>
            <p className="max-w-prose">{question.explanation}</p>
          </div>
        )}
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        {locked ? (
          <>
            <button type="button" className="btn btn-primary" onClick={next.go}>
              {next.label}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                change("");
                setHints(0);
                setShowSolution(false);
              }}
            >
              Answer it again
            </button>
          </>
        ) : (
          <>
            <button type="submit" className="btn btn-primary" disabled={result?.status === "incorrect"}>
              {result?.status === "incorrect" ? "Change your answer to retry" : "Check answer"}
            </button>
            {hints < question.hints.length && (
              <button type="button" className="btn" onClick={() => setHints(hints + 1)}>
                {hints === 0 ? "Give me a hint" : "Another hint"}
              </button>
            )}
            {result?.status === "incorrect" && (
              <button type="button" className="btn" onClick={() => setShowSolution(true)}>
                Show the answer
              </button>
            )}
          </>
        )}
      </div>
    </form>
  );
}
