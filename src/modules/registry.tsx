"use client";

import type { Lesson } from "@/types/lesson";
import type { Question } from "@/types/question";
import { PSEUDOCODE as SEARCH_PSEUDOCODE, SEARCH_IDS } from "./dsa/searching/algorithms";
import { generateSearchQuestion } from "./dsa/searching/generate-question";
import { SearchExplorer } from "./dsa/searching/SearchExplorer";
import { ALGORITHM_IDS, PSEUDOCODE as SORT_PSEUDOCODE } from "./dsa/sorting/algorithms";
import { generateTraceQuestion } from "./dsa/sorting/generate-question";
import { SortingExplorer } from "./dsa/sorting/SortingExplorer";

export interface ExplorerProps {
  variantId: string;
  active: boolean;
  onFinish: () => void;
}

/** Everything a learning room needs beyond the lesson's own data and questions. */
interface LessonModule {
  Explorer: React.ComponentType<ExplorerProps>;
  pseudocode: (variantId: string) => readonly string[];
  generate: (variantId: string, seed: number) => Question;
}

function pick<T extends string>(ids: readonly T[], id: string): T {
  const found = ids.find((x) => x === id);
  if (!found) throw new Error(`Unknown algorithm: ${id}`);
  return found;
}

export const MODULES: Record<Lesson["visualization"], LessonModule> = {
  sorting: {
    Explorer: ({ variantId, ...rest }) => <SortingExplorer algorithm={pick(ALGORITHM_IDS, variantId)} {...rest} />,
    pseudocode: (id) => SORT_PSEUDOCODE[pick(ALGORITHM_IDS, id)],
    generate: (id, seed) => generateTraceQuestion(pick(ALGORITHM_IDS, id), seed),
  },
  searching: {
    Explorer: ({ variantId, ...rest }) => <SearchExplorer algorithm={pick(SEARCH_IDS, variantId)} {...rest} />,
    pseudocode: (id) => SEARCH_PSEUDOCODE[pick(SEARCH_IDS, id)],
    generate: (id, seed) => generateSearchQuestion(pick(SEARCH_IDS, id), seed),
  },
};
