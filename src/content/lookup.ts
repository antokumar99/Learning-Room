import { SEARCH_IDS } from "@/modules/dsa/searching/algorithms";
import { generateSearchQuestion } from "@/modules/dsa/searching/generate-question";
import { ALGORITHM_IDS } from "@/modules/dsa/sorting/algorithms";
import { generateTraceQuestion } from "@/modules/dsa/sorting/generate-question";
import type { Question } from "@/types/question";
import { SEARCHING_QUESTIONS } from "./dsa/searching-questions";
import { SORTING_QUESTIONS } from "./dsa/sorting-questions";

export const QUESTIONS: readonly Question[] = [...SORTING_QUESTIONS, ...SEARCHING_QUESTIONS];

export const questionsFor = (topicId: string) => QUESTIONS.filter((q) => q.topicId === topicId);

/** Find a bank question, or rebuild a generated one from the seed in its id. */
export function findQuestion(id: string): Question | undefined {
  const match = /^generated-([a-z]+)-(\d{1,10})$/.exec(id);
  if (!match) return QUESTIONS.find((q) => q.id === id);
  const seed = Number(match[2]);
  const sort = ALGORITHM_IDS.find((a) => a === match[1]);
  if (sort) return generateTraceQuestion(sort, seed);
  const search = SEARCH_IDS.find((a) => a === match[1]);
  return search && generateSearchQuestion(search, seed);
}
