import { LESSONS } from "@/content/catalogue";
import type { Question } from "@/types/question";
import { SEARCH_IDS } from "./dsa/searching/algorithms";
import { generateSearchQuestion } from "./dsa/searching/generate-question";
import { ALGORITHM_IDS } from "./dsa/sorting/algorithms";
import { generateTraceQuestion } from "./dsa/sorting/generate-question";
import { DB_DRAFTS } from "./db/generate-question";
import { DSA_DRAFTS } from "./dsa/structures/generate-question";
import { OS_DRAFTS } from "./os/generate-question";
import { questionFromDraft, type Draft } from "./question-draft";
import { SIMULATOR_IDS, type SimulatorId } from "./simulators";

type Generate = (seed: number) => Question;

const DRAFTS: Record<SimulatorId, (random: () => number) => Draft> = { ...DSA_DRAFTS, ...OS_DRAFTS, ...DB_DRAFTS };

const topicOf = (variantId: string) => LESSONS.find((l) => l.variants.some((v) => v.id === variantId))?.topicId ?? "";

/** Makes practice questions, by lesson part. Used by the page and again by the server when it marks an answer. */
export const GENERATORS: ReadonlyMap<string, Generate> = new Map<string, Generate>([
  ...ALGORITHM_IDS.map((id) => [id, (seed: number) => generateTraceQuestion(id, seed)] as const),
  ...SEARCH_IDS.map((id) => [id, (seed: number) => generateSearchQuestion(id, seed)] as const),
  ...SIMULATOR_IDS.map((id) => [id, (seed: number) => questionFromDraft(DRAFTS[id], topicOf(id), id, seed)] as const),
]);

export function generateQuestion(variantId: string, seed: number): Question {
  const generate = GENERATORS.get(variantId);
  if (!generate) throw new Error(`No question generator for ${variantId}`);
  return generate(seed);
}
