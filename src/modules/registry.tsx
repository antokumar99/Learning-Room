"use client";

import type { Lesson } from "@/types/lesson";
import type { Question } from "@/types/question";
import { SORTING_QUESTIONS } from "@/content/dsa/sorting-questions";
import { ALGORITHM_IDS, PSEUDOCODE, type AlgorithmId } from "./dsa/sorting/algorithms";
import { generateTraceQuestion } from "./dsa/sorting/generate-question";
import { SortingExplorer } from "./dsa/sorting/SortingExplorer";

export interface ExplorerProps {
  variantId: string;
  active: boolean;
  onFinish: () => void;
}

/** Everything a learning room needs beyond the lesson's own data. */
interface LessonModule {
  Explorer: React.ComponentType<ExplorerProps>;
  pseudocode: (variantId: string) => readonly string[];
  questions: readonly Question[];
  generate: (variantId: string, seed: number) => Question;
}

function asAlgorithm(id: string): AlgorithmId {
  const found = ALGORITHM_IDS.find((a) => a === id);
  if (!found) throw new Error(`Unknown sorting algorithm: ${id}`);
  return found;
}

export const MODULES: Record<Lesson["visualization"], LessonModule> = {
  sorting: {
    Explorer: ({ variantId, ...rest }) => <SortingExplorer algorithm={asAlgorithm(variantId)} {...rest} />,
    pseudocode: (id) => PSEUDOCODE[asAlgorithm(id)],
    questions: SORTING_QUESTIONS,
    generate: (id, seed) => generateTraceQuestion(asAlgorithm(id), seed),
  },
};
