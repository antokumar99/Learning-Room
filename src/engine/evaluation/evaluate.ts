import type { Question } from "@/types/question";

export type Evaluation =
  /** Not a usable answer. It is not recorded as an attempt. */
  | { status: "invalid"; feedback: string }
  | { status: "correct" | "incorrect"; feedback: string };

const NUMBER = /^[+-]?(\d+(\.\d+)?|\.\d+)$/;

const normalise = (text: string) =>
  text
    .toLowerCase()
    .replace(/[-_]+/g, " ")
    .replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N}() ]/gu, "")
    .replace(/\s+/g, " ")
    .trim();

const sameList = (a: readonly number[], b: readonly number[]) => a.length === b.length && a.every((v, i) => v === b[i]);
const ascending = (list: readonly number[]) => [...list].sort((a, b) => a - b);

const correct: Evaluation = { status: "correct", feedback: "Correct." };
const incorrect = (feedback: string): Evaluation => ({ status: "incorrect", feedback });
const invalid = (feedback: string): Evaluation => ({ status: "invalid", feedback });

/** Mark a raw answer. Pure and deterministic. */
export function evaluate(question: Question, raw: string): Evaluation {
  const text = raw.trim();
  if (text === "") return invalid("Enter an answer first.");
  const why = (match: (answer: unknown) => boolean) => question.mistakes.find((m) => match(m.answer))?.why;

  switch (question.type) {
    case "mcq":
      if (!question.options.some((o) => o.id === text)) return invalid("Choose one of the options.");
      return text === question.correct
        ? correct
        : incorrect(why((a) => a === text) ?? "That option does not describe what the algorithm does.");

    case "boolean": {
      if (text !== "true" && text !== "false") return invalid("Choose true or false.");
      const value = text === "true";
      return value === question.correct ? correct : incorrect(why((a) => a === value) ?? "It is the other way round.");
    }

    case "numeric": {
      if (!NUMBER.test(text)) return invalid("Enter a single number, such as 12.");
      const value = Number(text);
      if (Math.abs(value - question.correct) <= question.tolerance) return correct;
      return incorrect(why((a) => a === value) ?? (value > question.correct ? "That is too high." : "That is too low."));
    }

    case "text": {
      const value = normalise(text);
      if (value === "") return invalid("Enter an answer in words.");
      if (question.accepted.some((a) => normalise(a) === value)) return correct;
      return incorrect(why((a) => typeof a === "string" && normalise(a) === value) ?? "That is not the term we need here.");
    }

    case "sequence": {
      const tokens = text.replace(/^\[|\]$/g, "").trim().split(/\s*,\s*|\s+/);
      if (!tokens.every((t) => NUMBER.test(t))) return invalid("Enter the values separated by commas, such as 3, 1, 2.");
      const list = tokens.map(Number);
      const expected = question.correct;
      if (sameList(list, expected)) return correct;
      const known = why((a) => Array.isArray(a) && sameList(a, list));
      if (question.asks === "steps") {
        if (known) return incorrect(known);
        const wrong = expected.findIndex((v, i) => v !== list[i]);
        if (wrong === -1) return incorrect("Your list starts correctly, but it goes on for too long. When does the algorithm stop?");
        if (wrong === list.length) return incorrect("Your list is correct so far, but the algorithm has not stopped yet.");
        return incorrect(`Check number ${wrong + 1} in your list. That is where it first goes wrong.`);
      }
      if (list.length !== expected.length) {
        return incorrect(`You entered ${list.length} values, but there should be ${expected.length}.`);
      }
      if (!sameList(ascending(list), ascending(expected))) {
        return incorrect("Your answer does not contain the same values as the question. Check for a missing or changed value.");
      }
      if (known) return incorrect(known);
      return incorrect(`Check index ${list.findIndex((v, i) => v !== expected[i])}. That is the first value out of place.`);
    }
  }
}

export function correctAnswerText(question: Question): string {
  switch (question.type) {
    case "mcq":
      return question.options.find((o) => o.id === question.correct)?.text ?? "";
    case "boolean":
      return question.correct ? "True" : "False";
    case "numeric":
      return String(question.correct);
    case "text":
      return question.accepted[0] ?? "";
    case "sequence":
      return question.correct.join(", ");
  }
}

/** The reverse of `submittedText`, so a saved answer can be marked again. */
export function rawFromSubmitted(question: Question, submitted: string): string {
  if (question.type === "mcq") return question.options.find((o) => o.text === submitted)?.id ?? "";
  if (question.type === "boolean") return submitted.toLowerCase();
  return submitted;
}

/** What the student submitted, in words rather than option ids. */
export function submittedText(question: Question, raw: string): string {
  if (question.type === "mcq") return question.options.find((o) => o.id === raw)?.text ?? raw;
  if (question.type === "boolean") return raw === "true" ? "True" : "False";
  return raw.trim();
}
