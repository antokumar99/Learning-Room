import { ARRAY_SIMULATORS } from "./dsa/structures/arrays";
import { GRAPH_SIMULATORS } from "./dsa/structures/graphs";
import { LIST_SIMULATORS } from "./dsa/structures/linked-list";
import { LINE_SIMULATORS } from "./dsa/structures/stack-queue";
import { PAGING_SIMULATORS } from "./os/paging";
import { SCHEDULING_SIMULATORS } from "./os/scheduling";
import type { Simulator } from "./simulator";
import { TREE_SIMULATORS } from "./dsa/structures/trees";

/** Every simulator that uses the shared drawing, by lesson part. */
const ALL = { ...ARRAY_SIMULATORS, ...LINE_SIMULATORS, ...LIST_SIMULATORS, ...TREE_SIMULATORS, ...GRAPH_SIMULATORS, ...SCHEDULING_SIMULATORS, ...PAGING_SIMULATORS };
export type SimulatorId = keyof typeof ALL;
export const SIMULATORS: Readonly<Record<SimulatorId, Simulator>> = ALL;
export const SIMULATOR_IDS = Object.keys(ALL) as SimulatorId[];
