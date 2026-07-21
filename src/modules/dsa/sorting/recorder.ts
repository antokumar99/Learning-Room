import type { Counters, Frame, Item, OpKind, Prediction, Slot } from "@/engine/simulation/types";

type Details = Partial<Pick<Frame, "active" | "marker" | "range" | "prediction">>;

/** Holds the array an algorithm works on and records a frame for every meaningful operation. */
export class Recorder {
  readonly frames: Frame[] = [];
  pass = 0;
  private main: Slot[];
  private aux: Slot[];
  private ordered = new Set<number>();
  private sorted = new Set<number>();
  private counters: Counters = { comparisons: 0, swaps: 0, writes: 0 };

  constructor(values: readonly number[]) {
    this.main = values.map((value, id) => ({ id, value }));
    this.aux = values.map(() => null);
  }

  get length() {
    return this.main.length;
  }

  at(i: number): number {
    return this.item(this.main, i).value;
  }

  held(i: number): number {
    return this.item(this.aux, i).value;
  }

  record(op: OpKind, line: number, description: string, details: Details = {}) {
    this.frames.push({
      op,
      line,
      description,
      pass: this.pass,
      main: [...this.main],
      aux: [...this.aux],
      active: details.active ?? [],
      marker: details.marker ?? null,
      range: details.range ?? null,
      ordered: [...this.ordered].filter((i) => !this.sorted.has(i)),
      sorted: [...this.sorted],
      counters: { ...this.counters },
      ...(details.prediction ? { prediction: details.prediction } : {}),
    });
  }

  compare(line: number, description: string, details: Details & { prediction: Prediction }) {
    this.counters.comparisons++;
    this.record("compare", line, description, details);
  }

  swap(i: number, j: number) {
    const a = this.item(this.main, i);
    this.main[i] = this.item(this.main, j);
    this.main[j] = a;
    this.counters.swaps++;
    this.counters.writes += 2;
  }

  /** Move a value within the main array, leaving a gap behind. */
  shift(from: number, to: number) {
    this.main[to] = this.item(this.main, from);
    this.main[from] = null;
    this.counters.writes++;
  }

  /** Take a value out of the main array and hold it at `slot`. */
  lift(from: number, slot: number) {
    this.aux[slot] = this.item(this.main, from);
    this.main[from] = null;
  }

  moveHeld(from: number, to: number) {
    const item = this.item(this.aux, from);
    this.aux[from] = null;
    this.aux[to] = item;
  }

  /** Put a held value back into the main array at the same slot. */
  drop(slot: number) {
    this.main[slot] = this.item(this.aux, slot);
    this.aux[slot] = null;
    this.counters.writes++;
  }

  setOrdered(lo: number, hi: number) {
    for (let i = lo; i <= hi; i++) this.ordered.add(i);
  }

  clearOrdered(i: number) {
    this.ordered.delete(i);
  }

  settle(lo: number, hi = lo) {
    for (let i = lo; i <= hi; i++) this.sorted.add(i);
  }

  private item(lane: Slot[], i: number): Item {
    const item = lane[i];
    if (!item) throw new Error(`No value at index ${i}`);
    return item;
  }
}
