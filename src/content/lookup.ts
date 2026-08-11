import { ALGORITHM_IDS } from "@/modules/dsa/sorting/algorithms";
import { generateTraceQuestion } from "@/modules/dsa/sorting/generate-question";
import type { Question } from "@/types/question";
import { SORTING_QUESTIONS } from "./dsa/sorting-questions";

/** Find a bank question, or rebuild a generated one from the seed in its id. */
export function findQuestion(id: string): Question | undefined {
  const match = /^generated-([a-z]+)-(\d{1,10})$/.exec(id);
  if (!match) return SORTING_QUESTIONS.find((q) => q.id === id);
  const algorithm = ALGORITHM_IDS.find((a) => a === match[1]);
  return algorithm && generateTraceQuestion(algorithm, Number(match[2]));
}
