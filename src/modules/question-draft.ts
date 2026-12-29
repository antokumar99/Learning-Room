import { questionSchema, type Difficulty, type Question } from "@/types/question";
import { seededRandom } from "./dsa/array-input";

type Answer = number | number[];

/** The part of a generated question that differs from one lesson part to the next. */
export interface Draft {
  type: "numeric" | "sequence";
  asks?: "steps";
  difficulty: Difficulty;
  text: string;
  correct: Answer;
  hints: string[];
  explanation: string;
  mistakes: { answer: Answer; why: string }[];
}

const same = (a: Answer, b: Answer) => String(a) === String(b);

/** Build a question whose answer comes from the simulation engine. Same seed, same question. */
export function questionFromDraft(make: (random: () => number) => Draft, topicId: string, variantId: string, seed: number): Question {
  const draft = make(seededRandom(seed));
  // Drop a "mistake" that happens to be right this time, and any repeated one.
  const mistakes = draft.mistakes.filter((m, i, all) => !same(m.answer, draft.correct) && all.findIndex((o) => same(o.answer, m.answer)) === i);
  return questionSchema.parse({ ...draft, mistakes, id: `generated-${variantId}-${seed}`, topicId, variantId, source: "generated", status: "verified" });
}
