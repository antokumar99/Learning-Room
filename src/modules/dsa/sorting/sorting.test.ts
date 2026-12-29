import { describe, expect, it } from "vitest";
import { ALGORITHM_IDS, MAX_LENGTH, PSEUDOCODE, arrayAfterPass, finalFrame, simulate, values } from "./algorithms";
import { parseArray, randomArray, seededRandom } from "../array-input";
import { PRESETS } from "./presets";

const trusted = (input: readonly number[]) => [...input].sort((a, b) => a - b);

const cases: Record<string, readonly number[]> = {
  empty: [],
  one: [5],
  two: [2, 1],
  duplicates: [3, 1, 3, 2, 1],
  "all equal": [4, 4, 4, 4],
  sorted: [1, 2, 3, 4, 5],
  reversed: [5, 4, 3, 2, 1],
  negatives: [0, -5, 3, -1, -5],
};
for (const p of PRESETS) cases[`preset ${p.label}`] = p.values;
const random = seededRandom(42);
for (let i = 0; i < 100; i++) cases[`random ${i}`] = randomArray(i % (MAX_LENGTH + 1), random, -20, 20);

describe.each(ALGORITHM_IDS)("%s sort", (id) => {
  it("matches the trusted sort for every case", () => {
    for (const [name, input] of Object.entries(cases)) {
      expect(values(finalFrame(simulate(id, input))), name).toEqual(trusted(input));
    }
  });

  it("never loses or duplicates an item in any frame", () => {
    for (const input of Object.values(cases)) {
      for (const f of simulate(id, input)) {
        const ids = [...f.main, ...f.aux].flatMap((s) => (s ? [s.id] : [])).sort((a, b) => a - b);
        expect(ids).toEqual(input.map((_, i) => i));
      }
    }
  });

  it("only marks an index sorted when its value is final", () => {
    for (const input of Object.values(cases)) {
      const expected = trusted(input);
      for (const f of simulate(id, input)) {
        for (const i of f.sorted) expect(f.main[i]?.value).toBe(expected[i]);
        const run = f.ordered.filter((i) => f.main[i]).sort((a, b) => a - b);
        // Merge sort has several separate ordered runs, so only insertion's single run is checked.
        if (id === "insertion") {
          for (let k = 1; k < run.length; k++) {
            expect(f.main[run[k - 1]!]!.value).toBeLessThanOrEqual(f.main[run[k]!]!.value);
          }
        }
      }
    }
  });

  it("asks predictions whose answers agree with the next step", () => {
    for (const input of Object.values(cases)) {
      const frames = simulate(id, input);
      frames.forEach((f, i) => {
        expect(Boolean(f.prediction)).toBe(f.op === "compare");
        if (!f.prediction) return;
        const next = frames[i + 1]!;
        if (id === "merge") {
          const taken = next.aux[next.active[0]!]!.value;
          expect(f.prediction.options[f.prediction.answer]).toContain(String(taken));
        } else {
          expect(next.op === "keep").toBe(f.prediction.answer === 1);
        }
      });
    }
  });

  it("counts one comparison per compare frame and points at real pseudocode", () => {
    for (const input of Object.values(cases)) {
      const frames = simulate(id, input);
      expect(finalFrame(frames).counters.comparisons).toBe(frames.filter((f) => f.op === "compare").length);
      for (const f of frames) expect(PSEUDOCODE[id][f.line]).toBeDefined();
    }
  });

  it("is reproducible and does not change its input", () => {
    const input = Object.freeze([3, 1, 2]);
    expect(simulate(id, input)).toEqual(simulate(id, input));
  });
});

describe("known behaviour", () => {
  const counters = (id: (typeof ALGORITHM_IDS)[number], input: number[]) => finalFrame(simulate(id, input)).counters;

  it("matches textbook counts", () => {
    expect(counters("bubble", [1, 2, 3, 4, 5])).toEqual({ comparisons: 4, swaps: 0, writes: 0 });
    expect(counters("bubble", [5, 4, 3, 2, 1])).toEqual({ comparisons: 10, swaps: 10, writes: 20 });
    expect(counters("selection", [5, 4, 3, 2, 1])).toEqual({ comparisons: 10, swaps: 2, writes: 4 });
    expect(counters("selection", [1, 2, 3, 4, 5]).comparisons).toBe(10);
    expect(counters("insertion", [1, 2, 3, 4, 5]).comparisons).toBe(4);
    expect(counters("insertion", [5, 4, 3, 2, 1]).comparisons).toBe(10);
    expect(counters("merge", [1, 2, 3, 4]).comparisons).toBe(4);
  });

  it("gives the known array after a pass", () => {
    expect(arrayAfterPass(simulate("bubble", [5, 1, 4, 2]), 1)).toEqual([1, 4, 2, 5]);
    expect(arrayAfterPass(simulate("selection", [5, 1, 4, 2]), 1)).toEqual([1, 5, 4, 2]);
    expect(arrayAfterPass(simulate("insertion", [5, 1, 4, 2]), 2)).toEqual([1, 4, 5, 2]);
    expect(arrayAfterPass(simulate("merge", [5, 1, 4, 2]), 2)).toEqual([1, 5, 2, 4]);
  });

  it("keeps equal values in order for the stable sorts", () => {
    for (const id of ["bubble", "insertion", "merge"] as const) {
      for (const input of Object.values(cases)) {
        const main = finalFrame(simulate(id, input)).main;
        for (let i = 1; i < main.length; i++) {
          if (main[i - 1]!.value === main[i]!.value) expect(main[i - 1]!.id).toBeLessThan(main[i]!.id);
        }
      }
    }
  });
});

describe("parseArray", () => {
  it.each([
    ["", []],
    ["5", [5]],
    ["5, 3,8", [5, 3, 8]],
    ["5 3  8", [5, 3, 8]],
    ["-4, +2, -0", [-4, 2, 0]],
  ])("accepts %j", (text, expected) => expect(parseArray(text, 12)).toEqual({ ok: true, values: expected }));

  it.each(["1,,2", "1,", "a", "1.5", "100", "1e1", Array(13).fill(1).join(",")])("rejects %j", (text) =>
    expect(parseArray(text, 12).ok).toBe(false),
  );
});
