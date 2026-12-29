"use client";

import { StructureExplorer } from "@/components/learning/StructureExplorer";
import type { Lesson } from "@/types/lesson";
import { PSEUDOCODE as SEARCH_PSEUDOCODE, SEARCH_IDS } from "./dsa/searching/algorithms";
import { SearchExplorer } from "./dsa/searching/SearchExplorer";
import { ALGORITHM_IDS, PSEUDOCODE as SORT_PSEUDOCODE } from "./dsa/sorting/algorithms";
import { SortingExplorer } from "./dsa/sorting/SortingExplorer";
import { SIMULATORS, SIMULATOR_IDS } from "./simulators";

export interface ExplorerProps {
  variantId: string;
  active: boolean;
  onFinish: () => void;
}

/** What a learning room needs to draw a lesson. Questions are found by topic, in content/lookup. */
interface LessonModule {
  Explorer: React.ComponentType<ExplorerProps>;
  pseudocode: (variantId: string) => readonly string[];
}

function pick<T extends string>(ids: readonly T[], id: string): T {
  const found = ids.find((x) => x === id);
  if (!found) throw new Error(`Unknown lesson part: ${id}`);
  return found;
}

export const MODULES: Record<Lesson["visualization"], LessonModule> = {
  sorting: {
    Explorer: ({ variantId, ...rest }) => <SortingExplorer algorithm={pick(ALGORITHM_IDS, variantId)} {...rest} />,
    pseudocode: (id) => SORT_PSEUDOCODE[pick(ALGORITHM_IDS, id)],
  },
  searching: {
    Explorer: ({ variantId, ...rest }) => <SearchExplorer algorithm={pick(SEARCH_IDS, variantId)} {...rest} />,
    pseudocode: (id) => SEARCH_PSEUDOCODE[pick(SEARCH_IDS, id)],
  },
  structure: {
    // Each part has its own form, so the key starts it afresh.
    Explorer: ({ variantId, ...rest }) => <StructureExplorer key={variantId} simulator={SIMULATORS[pick(SIMULATOR_IDS, variantId)]} {...rest} />,
    pseudocode: (id) => SIMULATORS[pick(SIMULATOR_IDS, id)].pseudocode,
  },
};
