import { describe, expect, it } from "vitest";
import { QUESTIONS } from "@/content/lookup";
import { correctAnswerText, evaluate } from "@/engine/evaluation/evaluate";
import { seededRandom } from "../dsa/array-input";
import { distinct, pickInt } from "../simulator";
import { MAX_KEYS, buildBTree, childFor, insertBTree, leavesOf, rangeBTree, scanTable, searchBTree, type BTree } from "./indexing";
import { hash, hashJoin, mergeJoin, nestedLoopJoin, randomKeys } from "./joins";

const r = seededRandom(41);
const last = <T>(list: readonly T[]) => list[list.length - 1]!;
const sorted = (v: readonly number[]) => [...v].sort((a, b) => a - b);

/** Everything that has to be true of a B+ tree. Returns its height. */
function checkTree(tree: BTree, keys: readonly number[]): number {
  const seen = new Set<number>();
  const leaves: number[] = [];
  const walk = (id: number, low: number, high: number): number => {
    const { keys: own, children } = tree.nodes[id]!;
    expect(seen.has(id)).toBe(false);
    seen.add(id);
    expect(own).toEqual(sorted(own));
    expect(own.length).toBeLessThanOrEqual(MAX_KEYS);
    for (const k of own) expect(k >= low && k < high).toBe(true);
    if (id !== tree.root) expect(own.length).toBeGreaterThanOrEqual(1);
    if (children.length === 0) {
      leaves.push(id);
      return 1;
    }
    expect(children.length).toBe(own.length + 1);
    const heights = children.map((c, i) => walk(c, own[i - 1] ?? low, own[i] ?? high));
    expect(new Set(heights).size, "all leaves at the same depth").toBe(1);
    return heights[0]! + 1;
  };
  const height = walk(tree.root, -Infinity, Infinity);
  expect(seen.size).toBe(Object.keys(tree.nodes).length);
  expect(leavesOf(tree).map((l) => l.id)).toEqual(leaves);
  expect(leavesOf(tree).flatMap((l) => l.keys)).toEqual(sorted(keys));
  return height;
}

describe("table scan", () => {
  it("reads pages up to the one with the row", () => {
    for (let i = 0; i < 200; i++) {
      const rows = distinct(r, pickInt(r, 0, 24), 0, 60);
      const target = pickInt(r, 0, 60);
      const at = rows.indexOf(target);
      const end = last(scanTable({ rows, target }));
      expect([end.read, end.found]).toEqual(at === -1 ? [Math.ceil(rows.length / 4), -1] : [Math.floor(at / 4) + 1, Math.floor(at / 4)]);
    }
  });
});

describe("B+ tree", () => {
  it("stays valid after every insertion, in any order", () => {
    const heights = new Set<number>();
    for (let i = 0; i < 300; i++) {
      const keys = distinct(r, pickInt(r, 0, 30), 0, 99);
      heights.add(checkTree(buildBTree(keys), keys));
    }
    for (const keys of [Array.from({ length: 40 }, (_, i) => i), Array.from({ length: 40 }, (_, i) => 40 - i)]) heights.add(checkTree(buildBTree(keys), keys));
    expect(Math.max(...heights)).toBeGreaterThanOrEqual(4);
  });

  it("inserts, finds and ranges like a sorted list", () => {
    for (let i = 0; i < 80; i++) {
      const keys = distinct(r, pickInt(r, 0, 12), 0, 40);
      const height = checkTree(buildBTree(keys), keys);
      for (let target = 0; target <= 41; target += 1) {
        const found = last(searchBTree({ keys, target }));
        expect(found.found).toBe(keys.includes(target));
        expect(found.path).toHaveLength(height);
      }
      const target = pickInt(r, 0, 41);
      checkTree(last(insertBTree({ keys, target })), [...new Set([...keys, target])]);
      const from = pickInt(r, 0, 40);
      const to = pickInt(r, from, 41);
      const range = last(rangeBTree({ keys, from, to }));
      expect(range.output).toEqual(sorted(keys.filter((k) => k >= from && k <= to)));
      expect(new Set(range.path).size).toBe(range.path.length);
    }
  });

  it("says that no other page changes only when that is true", () => {
    for (let i = 0; i < 200; i++) {
      const [target, ...keys] = distinct(r, pickInt(r, 2, 12), 0, 99) as [number, ...number[]];
      const before = Object.keys(buildBTree(keys).nodes).length;
      const frames = insertBTree({ keys, target });
      expect(frames.some((f) => f.description.includes("No other page changes"))).toBe(Object.keys(last(frames).nodes).length === before);
    }
  });
});

describe("joins", () => {
  it("all return exactly the matching pairs", () => {
    for (let i = 0; i < 400; i++) {
      const input = { left: randomKeys(r, pickInt(r, 0, 6), pickInt(r, 2, 12)), right: randomKeys(r, pickInt(r, 0, 8), pickInt(r, 2, 12)) };
      const pairs = input.left.flatMap((a, x) => input.right.flatMap((b, y) => (a === b ? [`${x}-${y}`] : []))).sort();
      const ends = [nestedLoopJoin, hashJoin, mergeJoin].map((join) => last(join(input)));
      for (const end of ends) {
        expect(end.output.map(([x, y]) => `${x}-${y}`).sort()).toEqual(pairs);
        for (const [x, y, key] of end.output) expect([input.left[x], input.right[y]]).toEqual([key, key]);
      }
      const [nested, hashed, merged] = ends as [(typeof ends)[number], (typeof ends)[number], (typeof ends)[number]];
      expect(nested.comparisons).toBe(input.left.length * input.right.length);
      expect(hashed.comparisons).toBe(input.right.reduce((n, b) => n + input.left.filter((a) => a % 4 === b % 4).length, 0));
      expect(merged.output.map((o) => o[2])).toEqual(sorted(merged.output.map((o) => o[2])));
      if (new Set(input.left).size === input.left.length && new Set(input.right).size === input.right.length) {
        expect(merged.comparisons).toBeLessThanOrEqual(2 * (input.left.length + input.right.length));
      }
    }
  });
});

describe("question bank", () => {
  const SIX = [10, 20, 30, 40, 50, 60];
  const keysOf = (f: ReturnType<typeof mergeJoin>) => last(f).output.map((o) => o[2]);
  const split = last(insertBTree({ keys: [10, 20, 30], target: 25 }));
  const level3 = buildBTree(Array.from({ length: 12 }, (_, i) => i + 1));
  const expected: Record<string, number | readonly number[]> = {
    "scan-worst": last(scanTable({ rows: Array.from({ length: 1000 }, (_, i) => i), target: -1 })).read,
    "scan-pages": last(scanTable({ rows: [42, 7, 19, 63, 88, 5, 31, 50, 12, 77], target: 31 })).read,
    "btree-link": childFor([30, 60], 60) + 1,
    "btree-levels": last(searchBTree({ keys: Array.from({ length: 12 }, (_, i) => i + 1), target: 5 })).path.length,
    "btree-copy-up": split.nodes[split.root]!.keys[0]!,
    "btree-leaves": leavesOf(buildBTree(SIX)).length,
    "range-result": last(rangeBTree({ keys: SIX, from: 15, to: 45 })).output,
    "range-leaves": last(rangeBTree({ keys: SIX, from: 15, to: 35 })).path.length - 1,
    "nested-count": last(nestedLoopJoin({ left: [1, 2, 3, 4], right: [1, 2, 3, 4, 5] })).comparisons,
    "nested-result": last(nestedLoopJoin({ left: [1, 2, 2, 3], right: [2, 2, 3, 5] })).output.length,
    "hash-bucket": hash(14),
    "hash-count": last(hashJoin({ left: [1, 2, 5], right: [5, 2, 7] })).comparisons,
    "merge-result": keysOf(mergeJoin({ left: [4, 2, 2, 7], right: [2, 7, 2, 9] })),
  };
  const mine = QUESTIONS.filter((q) => ["indexing", "joins"].includes(q.topicId));

  it("has every computed answer confirmed by the simulation engine", () => {
    expect(checkTree(level3, Array.from({ length: 12 }, (_, i) => i + 1))).toBe(3);
    expect(leavesOf(buildBTree(SIX)).map((l) => l.keys)).toEqual([[10, 20], [30, 40], [50, 60]]);
    const computed = mine.filter((q) => q.type === "numeric" || q.type === "sequence");
    expect(computed.map((q) => q.id).sort()).toEqual(Object.keys(expected).sort());
    for (const q of computed) if ("correct" in q) expect(q.correct, q.id).toEqual(expected[q.id]);
  });

  it("gives working feedback on every listed mistake", () => {
    for (const q of mine) {
      const right = q.type === "mcq" ? q.correct : q.type === "boolean" ? String(q.correct) : correctAnswerText(q);
      expect(evaluate(q, right).status, q.id).toBe("correct");
      for (const m of q.mistakes) expect(evaluate(q, String(m.answer)), q.id).toEqual({ status: "incorrect", feedback: m.why });
      if (q.type === "mcq") expect(q.mistakes.length, q.id).toBe(q.options.length - 1);
    }
  });
});
