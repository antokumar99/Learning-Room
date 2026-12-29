import type { Prediction, Step } from "@/engine/simulation/types";

export const MAX_LENGTH = 15;

export const SEARCH_IDS = ["linear", "binary", "lower"] as const;
export type SearchId = (typeof SEARCH_IDS)[number];

/** `line` numbers in the algorithms below are indices into these lists. */
export const PSEUDOCODE: Record<SearchId, readonly string[]> = {
  linear: ["for i from 0 to n-1", "  if a[i] == target: return i", "return -1"],
  binary: [
    "lo = 0, hi = n-1",
    "while lo ≤ hi",
    "  mid = floor((lo + hi) / 2)",
    "  if a[mid] == target: return mid",
    "  if a[mid] < target: lo = mid+1",
    "  else: hi = mid-1",
    "return -1",
  ],
  lower: [
    "lo = 0, hi = n",
    "while lo < hi",
    "  mid = floor((lo + hi) / 2)",
    "  if a[mid] < target: lo = mid+1",
    "  else: hi = mid",
    "if lo < n and a[lo] == target: return lo",
    "return -1",
  ],
};

export const needsSorted = (id: SearchId) => id !== "linear";
export const isSorted = (values: readonly number[]) => values.every((v, i) => i === 0 || values[i - 1]! <= v);

export interface SearchFrame extends Step {
  op: "start" | "pick" | "compare" | "narrow" | "done";
  /** Named positions to point at. In lower bound, `hi` may be one past the last index. */
  pointers: Readonly<Partial<Record<"i" | "lo" | "mid" | "hi", number>>>;
  /** Inclusive range of indices not yet ruled out, or null when none are left. */
  open: readonly [number, number] | null;
  /** The index being compared in this step. */
  checking: number | null;
  /** Values compared with the target so far. */
  checks: number;
  /** Set on the last frame: the index returned, or -1. */
  result: number | null;
}

type Draft = Partial<Omit<SearchFrame, "op" | "line" | "description" | "checks">>;

class Recorder {
  readonly frames: SearchFrame[] = [];
  private checks = 0;

  add(op: SearchFrame["op"], line: number, description: string, draft: Draft) {
    this.frames.push({ op, line, description, pointers: {}, open: null, checking: null, result: null, ...draft, checks: this.checks });
  }

  compare(line: number, description: string, draft: Draft & { prediction: Prediction }) {
    this.checks++;
    this.add("compare", line, description, draft);
  }
}

const range = (lo: number, hi: number) => (lo <= hi ? ([lo, hi] as const) : null);

function linear(r: Recorder, a: readonly number[], target: number) {
  const n = a.length;
  r.add("start", 0, `Look for ${target}, starting at index 0.`, { open: range(0, n - 1) });
  for (let i = 0; i < n; i++) {
    const value = a[i]!;
    r.compare(1, `Compare ${value} at index ${i} with the target ${target}.`, {
      pointers: { i },
      open: range(i, n - 1),
      checking: i,
      prediction: {
        prompt: "What happens next?",
        options: [`Return ${i}`, "Move to the next index"],
        answer: value === target ? 0 : 1,
      },
    });
    if (value === target) {
      return r.add("done", 1, `Found ${target}. Return index ${i}.`, { pointers: { i }, open: [i, i], result: i });
    }
    r.add("narrow", 0, `${value} is not ${target}, so index ${i} is ruled out.`, { pointers: { i }, open: range(i + 1, n - 1) });
  }
  r.add("done", 2, `Every index is ruled out. ${target} is not in the array, so return -1.`, { result: -1 });
}

function binary(r: Recorder, a: readonly number[], target: number) {
  let lo = 0;
  let hi = a.length - 1;
  r.add("start", 0, `Look for ${target}. Every index is still possible.`, { pointers: a.length ? { lo, hi } : {}, open: range(lo, hi) });
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    const value = a[mid]!;
    const pointers = { lo, mid, hi };
    const open = range(lo, hi);
    r.add("pick", 2, `The middle is floor((${lo} + ${hi}) / 2) = ${mid}.`, { pointers, open });
    r.compare(3, `Compare ${value} at index ${mid} with the target ${target}.`, {
      pointers,
      open,
      checking: mid,
      prediction: {
        prompt: "What happens next?",
        options: ["Search the left part", `Return ${mid}`, "Search the right part"],
        answer: value === target ? 1 : value < target ? 2 : 0,
      },
    });
    if (value === target) {
      return r.add("done", 3, `Found ${target}. Return index ${mid}.`, { pointers: { mid }, open: [mid, mid], result: mid });
    }
    if (value < target) {
      lo = mid + 1;
      r.add("narrow", 4, `${value} is less than ${target}, so rule out index ${mid} and everything left of it. Set lo to ${lo}.`, {
        pointers: { lo, hi },
        open: range(lo, hi),
      });
    } else {
      hi = mid - 1;
      r.add("narrow", 5, `${value} is greater than ${target}, so rule out index ${mid} and everything right of it. Set hi to ${hi}.`, {
        pointers: { lo, hi },
        open: range(lo, hi),
      });
    }
  }
  r.add("done", 6, `No indices are left. ${target} is not in the array, so return -1.`, { result: -1 });
}

function lower(r: Recorder, a: readonly number[], target: number) {
  const n = a.length;
  let lo = 0;
  let hi = n;
  // The answer lies in lo..hi, where hi = n means "past the end".
  const open = () => range(lo, Math.min(hi, n - 1));
  r.add("start", 0, `Look for the first ${target}. hi starts one past the end, in case every value is smaller.`, { pointers: { lo, hi }, open: open() });
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    const value = a[mid]!;
    const pointers = { lo, mid, hi };
    r.add("pick", 2, `The middle is floor((${lo} + ${hi}) / 2) = ${mid}.`, { pointers, open: open() });
    r.compare(3, `Is ${value}, at index ${mid}, less than the target ${target}?`, {
      pointers,
      open: open(),
      checking: mid,
      prediction: {
        prompt: "What happens next?",
        options: [`lo moves to ${mid + 1}`, `hi moves to ${mid}`],
        answer: value < target ? 0 : 1,
      },
    });
    if (value < target) {
      lo = mid + 1;
      r.add("narrow", 3, `Yes, so the first ${target} must come after index ${mid}. Set lo to ${lo}.`, { pointers: { lo, hi }, open: open() });
    } else {
      hi = mid;
      r.add(
        "narrow",
        4,
        value === target
          ? `No, they are equal. This may be the first ${target}, so keep index ${mid} and look further left. Set hi to ${hi}.`
          : `No, ${value} is greater. Nothing after index ${mid} can be the answer. Set hi to ${hi}.`,
        { pointers: { lo, hi }, open: open() },
      );
    }
  }
  if (lo === n) {
    return r.add("done", 6, `lo is past the end, so every value is less than ${target}. Return -1.`, { pointers: { lo, hi }, result: -1 });
  }
  const value = a[lo]!;
  r.compare(5, `lo and hi meet at index ${lo}. Compare ${value} with the target ${target}.`, {
    pointers: { lo, hi },
    open: [lo, lo],
    checking: lo,
    prediction: { prompt: "What is returned?", options: [String(lo), "-1"], answer: value === target ? 0 : 1 },
  });
  if (value === target) r.add("done", 5, `This is the first ${target}. Return index ${lo}.`, { pointers: { lo, hi }, open: [lo, lo], result: lo });
  else r.add("done", 6, `${value} is not ${target}, so ${target} is not in the array. Return -1.`, { result: -1 });
}

const RUNNERS: Record<SearchId, (r: Recorder, a: readonly number[], target: number) => void> = { linear, binary, lower };

/** Run a search and return every step. Pure: the same input always gives the same frames. */
export function simulateSearch(id: SearchId, values: readonly number[], target: number): SearchFrame[] {
  if (needsSorted(id) && !isSorted(values)) throw new Error(`${id} search needs sorted values`);
  const r = new Recorder();
  RUNNERS[id](r, values, target);
  return r.frames;
}

export function lastFrame(frames: readonly SearchFrame[]): SearchFrame {
  const last = frames[frames.length - 1];
  if (!last) throw new Error("A simulation always has at least one frame");
  return last;
}

/** The indices `mid` takes, in order. */
export const middles = (frames: readonly SearchFrame[]) => frames.flatMap((f) => (f.op === "pick" ? [f.pointers.mid!] : []));
