/** A value with a stable identity, so equal values can be told apart as they move. */
export interface Item {
  id: number;
  value: number;
}

export type Slot = Item | null;

export type OpKind =
  | "start"
  | "compare"
  | "keep"
  | "select"
  | "swap"
  | "lift"
  | "write"
  | "split"
  | "settle"
  | "done";

export interface Counters {
  comparisons: number;
  swaps: number;
  /** Values written into the main array. A swap is two writes. */
  writes: number;
}

/** A question a student can answer before seeing what the next step does. */
export interface Prediction {
  prompt: string;
  options: readonly string[];
  /** Index into `options`. */
  answer: number;
}

/** What every simulation step has, whatever it shows. Playback needs nothing else. */
export interface Step {
  description: string;
  /** Index into the algorithm's pseudocode. */
  line: number;
  prediction?: Prediction;
}

/** One complete, immutable snapshot of a sort. The renderer needs nothing else. */
export interface Frame extends Step {
  op: OpKind;
  /** 0 before the first pass. A pass is one outer iteration, or one merge. */
  pass: number;
  main: readonly Slot[];
  /** Values held outside the main array: insertion sort's key, merge sort's buffer. */
  aux: readonly Slot[];
  /** Indices in `main` or `aux` this step touches. */
  active: readonly number[];
  /** Current minimum in selection sort. */
  marker: number | null;
  /** Inclusive range being worked on. */
  range: readonly [number, number] | null;
  /** In order relative to each other, but may still move. */
  ordered: readonly number[];
  /** In final position. */
  sorted: readonly number[];
  counters: Counters;
}
