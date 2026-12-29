import type { Frame } from "@/engine/simulation/types";
import { Recorder } from "./recorder";

export const MAX_LENGTH = 12;

export const ALGORITHM_IDS = ["bubble", "selection", "insertion", "merge"] as const;
export type AlgorithmId = (typeof ALGORITHM_IDS)[number];

/** `line` numbers in the algorithms below are indices into these lists. */
export const PSEUDOCODE: Record<AlgorithmId, readonly string[]> = {
  bubble: [
    "for end from n-1 down to 1",
    "  swapped = false",
    "  for j from 0 to end-1",
    "    if a[j] > a[j+1]",
    "      swap a[j], a[j+1]",
    "      swapped = true",
    "  a[end] is final",
    "  if not swapped: stop",
  ],
  selection: [
    "for i from 0 to n-2",
    "  min = i",
    "  for j from i+1 to n-1",
    "    if a[j] < a[min]",
    "      min = j",
    "  if min ≠ i: swap a[i], a[min]",
    "  a[i] is final",
  ],
  insertion: [
    "for i from 1 to n-1",
    "  key = a[i]",
    "  j = i-1",
    "  while j ≥ 0 and a[j] > key",
    "    a[j+1] = a[j]",
    "    j = j-1",
    "  a[j+1] = key",
  ],
  merge: [
    "sort(lo, hi)",
    "  if lo ≥ hi: return",
    "  mid = floor((lo + hi) / 2)",
    "  sort(lo, mid); sort(mid+1, hi)",
    "  while both halves have values",
    "    if left ≤ right: take left",
    "    else: take right",
    "  take whatever remains",
    "  copy buffer back to a[lo..hi]",
  ],
};

function bubble(r: Recorder) {
  for (let end = r.length - 1; end >= 1; end--) {
    r.pass++;
    let swapped = false;
    for (let j = 0; j < end; j++) {
      const a = r.at(j);
      const b = r.at(j + 1);
      const range = [0, end] as const;
      r.compare(3, `Compare ${a} at index ${j} with ${b} at index ${j + 1}.`, {
        active: [j, j + 1],
        range,
        prediction: {
          prompt: `Will ${a} and ${b} swap?`,
          options: ["Yes, swap", "No, leave them"],
          answer: a > b ? 0 : 1,
        },
      });
      if (a > b) {
        r.swap(j, j + 1);
        swapped = true;
        r.record("swap", 4, `Swap, because ${a} is greater than ${b}.`, { active: [j, j + 1], range });
      } else {
        const why = a === b ? "they are equal" : `${a} is less than ${b}`;
        r.record("keep", 3, `Leave them, because ${why}.`, { active: [j, j + 1], range });
      }
    }
    r.settle(end);
    if (!swapped) {
      r.settle(0, end);
      r.record("settle", 7, "No swaps in this pass, so every pair is in order. Stop early.");
      return;
    }
    r.record("settle", 6, `Pass ${r.pass} is over. ${r.at(end)} is in its final place at index ${end}.`);
  }
}

function selection(r: Recorder) {
  const n = r.length;
  for (let i = 0; i < n - 1; i++) {
    r.pass++;
    let min = i;
    const range = [i, n - 1] as const;
    r.record("select", 1, `Start pass ${r.pass}. Assume ${r.at(i)} at index ${i} is the smallest.`, {
      marker: min,
      range,
    });
    for (let j = i + 1; j < n; j++) {
      const candidate = r.at(j);
      const smallest = r.at(min);
      r.compare(3, `Compare ${candidate} at index ${j} with the smallest so far, ${smallest}.`, {
        active: [j, min],
        marker: min,
        range,
        prediction: {
          prompt: `Does ${candidate} become the new smallest?`,
          options: ["Yes, new smallest", `No, keep ${smallest}`],
          answer: candidate < smallest ? 0 : 1,
        },
      });
      if (candidate < smallest) {
        min = j;
        r.record("select", 4, `${candidate} is smaller, so remember index ${j} as the minimum.`, {
          active: [j],
          marker: min,
          range,
        });
      } else {
        r.record("keep", 3, `${candidate} is not smaller than ${smallest}. The minimum stays the same.`, {
          active: [j],
          marker: min,
          range,
        });
      }
    }
    const value = r.at(min);
    if (min !== i) {
      const displaced = r.at(i);
      r.swap(i, min);
      r.record("swap", 5, `Swap the minimum ${value} into index ${i}. ${displaced} moves to index ${min}.`, {
        active: [i, min],
        range,
      });
    }
    r.settle(i);
    r.record(
      "settle",
      6,
      min === i
        ? `${value} was already at index ${i}, so no swap is needed. It is final.`
        : `${value} is in its final place at index ${i}.`,
    );
  }
}

function insertion(r: Recorder) {
  const n = r.length;
  if (n > 0) r.setOrdered(0, 0);
  for (let i = 1; i < n; i++) {
    r.pass++;
    const range = [0, i] as const;
    r.lift(i, i);
    const key = r.held(i);
    r.record("lift", 1, `Lift out ${key} from index ${i}. This is the key to insert.`, { active: [i], range });
    let gap = i;
    while (gap > 0) {
      const left = r.at(gap - 1);
      r.compare(3, `Compare ${left} at index ${gap - 1} with the key ${key}.`, {
        active: [gap - 1, gap],
        range,
        prediction: {
          prompt: `Does ${left} shift right to make room for ${key}?`,
          options: [`Yes, shift ${left}`, "No, stop here"],
          answer: left > key ? 0 : 1,
        },
      });
      if (left <= key) {
        const why = left === key ? "equal to" : "less than";
        r.record("keep", 3, `Stop, because ${left} is ${why} the key.`, { active: [gap - 1], range });
        break;
      }
      r.shift(gap - 1, gap);
      r.setOrdered(gap, gap);
      r.clearOrdered(gap - 1);
      r.moveHeld(gap, gap - 1);
      gap--;
      r.record("write", 4, `${left} is greater than ${key}, so shift it right to index ${gap + 1}.`, {
        active: [gap + 1],
        range,
      });
    }
    r.drop(gap);
    r.setOrdered(0, i);
    r.record("write", 6, `Put ${key} into the gap at index ${gap}. Indices 0 to ${i} are now in order.`, {
      active: [gap],
      range,
    });
  }
}

function merge(r: Recorder) {
  const sort = (lo: number, hi: number) => {
    if (lo >= hi) return;
    const mid = Math.floor((lo + hi) / 2);
    const range = [lo, hi] as const;
    const span = (a: number, b: number) => (a === b ? `index ${a}` : `indices ${a} to ${b}`);
    r.record("split", 2, `Split ${span(lo, hi)} into ${span(lo, mid)} and ${span(mid + 1, hi)}.`, { range });
    sort(lo, mid);
    sort(mid + 1, hi);

    r.pass++;
    let left = lo;
    let right = mid + 1;
    for (let slot = lo; slot <= hi; slot++) {
      if (left <= mid && right <= hi) {
        const a = r.at(left);
        const b = r.at(right);
        r.compare(5, `Compare ${a}, the front of the left half, with ${b}, the front of the right half.`, {
          active: [left, right],
          range,
          prediction: {
            prompt: "Which value goes into the buffer next?",
            options: [`${a} from the left`, `${b} from the right`],
            answer: a <= b ? 0 : 1,
          },
        });
        const takeLeft = a <= b;
        const from = takeLeft ? left++ : right++;
        r.lift(from, slot);
        const why = a === b ? "They are equal, so take the left one" : `Take ${takeLeft ? a : b}, the smaller value`;
        r.record("lift", takeLeft ? 5 : 6, `${why}, into buffer slot ${slot}.`, { active: [slot], range });
      } else {
        const fromLeft = left <= mid;
        const from = fromLeft ? left++ : right++;
        const value = r.at(from);
        r.lift(from, slot);
        r.record("lift", 7, `The ${fromLeft ? "right" : "left"} half is empty, so take ${value} without comparing.`, {
          active: [slot],
          range,
        });
      }
    }
    for (let i = lo; i <= hi; i++) r.drop(i);
    r.setOrdered(lo, hi);
    r.record("write", 8, `Copy the buffer back. ${span(lo, hi).replace(/^i/, "I")} are now in order.`, {
      active: Array.from({ length: hi - lo + 1 }, (_, k) => lo + k),
      range,
    });
  };
  sort(0, r.length - 1);
}

const RUNNERS: Record<AlgorithmId, (r: Recorder) => void> = { bubble, selection, insertion, merge };

/** Run an algorithm and return every step. Pure: the same input always gives the same frames. */
export function simulate(algorithm: AlgorithmId, input: readonly number[]): Frame[] {
  const r = new Recorder(input);
  const n = input.length;
  r.record("start", 0, n === 0 ? "The array is empty." : `Ready to sort ${n} ${n === 1 ? "value" : "values"}.`);
  RUNNERS[algorithm](r);
  if (n > 0) r.settle(0, n - 1);
  r.record("done", PSEUDOCODE[algorithm].length - 1, n < 2 ? "Fewer than two values, so there is nothing to sort." : "Done. The array is sorted.");
  return r.frames;
}

export function finalFrame(frames: readonly Frame[]): Frame {
  const last = frames[frames.length - 1];
  if (!last) throw new Error("A simulation always has at least one frame");
  return last;
}

export function values(frame: Frame): number[] {
  return frame.main.flatMap((slot) => (slot ? [slot.value] : []));
}

/** The array once the given pass (or merge) has finished. */
export function arrayAfterPass(frames: readonly Frame[], pass: number): number[] {
  const last = frames.findLast((frame) => frame.pass === pass);
  if (!last) throw new Error(`The run has no pass ${pass}`);
  return values(last);
}
