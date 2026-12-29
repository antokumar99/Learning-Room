import { describe, expect, it } from "vitest";
import { LESSONS } from "@/content/catalogue";
import { QUESTIONS } from "@/content/lookup";
import { correctAnswerText, evaluate } from "@/engine/evaluation/evaluate";
import { seededRandom } from "../array-input";
import { accessArray, insertIntoArray, removeFromArray } from "./arrays";
import { breadthFirst, depthFirst, neighbours, randomGraph, readGraph, type Graph } from "./graphs";
import { SIMULATOR_IDS } from "../../simulators";
import { insertIntoList, removeFromList, searchList, valuesOf } from "./linked-list";
import { distinct, pickInt } from "../../simulator";
import { QUEUE_CAPACITY, STACK_CAPACITY, runQueue, runStack, type Operation } from "./stack-queue";
import { buildTree, inorderIds, insertIntoTree, removeFromTree, searchTree, traverseInOrder, type Tree } from "./trees";

const r = seededRandom(11);
const last = <T>(list: readonly T[]) => list[list.length - 1]!;
const repeat = (n: number, run: () => void) => { for (let i = 0; i < n; i++) run(); };
const sorted = (v: readonly number[]) => [...v].sort((a, b) => a - b);

describe("arrays", () => {
  it("match the built-in operations, including at and past both ends", () => {
    for (let n = 0; n <= 6; n++) {
      const values = Array.from({ length: n }, () => pickInt(r, -9, 9));
      for (let i = -1; i <= n + 1; i++) {
        expect(last(accessArray({ values, index: i })).result).toBe(values[i] ?? null);
        const added = last(insertIntoArray({ values, index: i, value: 50 }));
        const canAdd = i >= 0 && i <= n;
        expect(added.cells).toEqual(canAdd ? values.toSpliced(i, 0, 50) : values);
        expect(added.moves).toBe(canAdd ? n - i : 0);
        const cut = last(removeFromArray({ values, index: i }));
        const canCut = i >= 0 && i < n;
        expect(cut.cells.filter((c) => c !== null)).toEqual(canCut ? values.toSpliced(i, 1) : values);
        expect(cut.moves).toBe(canCut ? n - i - 1 : 0);
      }
    }
  });
});

describe("stack and queue", () => {
  it("behave like a plain list with a size limit", () => {
    repeat(200, () => {
      const ops: Operation[] = Array.from({ length: 16 }, () => (r() < 0.6 ? pickInt(r, 1, 99) : null));
      for (const [run, capacity, take] of [[runStack, STACK_CAPACITY, "pop"], [runQueue, QUEUE_CAPACITY, "shift"]] as const) {
        const inside: number[] = [];
        const out: number[] = [];
        let refused = 0;
        for (const op of ops) {
          if (op === null && inside.length) out.push(inside[take]()!);
          else if (op === null) refused++;
          else if (inside.length < capacity) inside.push(op);
          else refused++;
        }
        const end = last(run(ops));
        expect(end.removed).toEqual(out);
        expect(end.refused).toBe(refused);
        expect(Array.from({ length: end.count }, (_, i) => end.slots[(end.front + i) % capacity])).toEqual(inside);
      }
    });
  });

  it("predict the value that comes out", () => {
    for (const run of [runStack, runQueue]) {
      const frames = run([1, 2, 3, null, 4, null, null]);
      const asked = frames.flatMap((f, i) => (f.prediction ? [[f.prediction.options[f.prediction.answer], String(last(frames[i + 1]!.removed))]] : []));
      expect(asked.length).toBeGreaterThan(1);
      for (const [a, b] of asked) expect(a).toBe(b);
    }
  });
});

describe("linked lists", () => {
  it("match the built-in operations and never lose a node", () => {
    for (let n = 0; n <= 6; n++) {
      const values = Array.from({ length: n }, () => pickInt(r, 1, 5));
      for (let target = 0; target <= 5; target++) {
        const at = values.indexOf(target);
        const found = last(searchList({ values, target }));
        expect([found.result, found.visited]).toEqual([at, at === -1 ? n : at + 1]);
        const cut = last(removeFromList({ values, target }));
        expect(valuesOf(cut)).toEqual(at === -1 ? values : values.toSpliced(at, 1));
      }
      for (let p = 0; p <= n; p++) {
        const frames = insertIntoList({ values, position: p, value: 9 });
        expect(valuesOf(last(frames))).toEqual(values.toSpliced(p, 0, 9));
        // Until the last link is set, the original list can still be followed from start to end.
        for (const f of frames) expect(valuesOf(f).filter((v) => v !== 9)).toEqual(values);
      }
    }
  });
});

const valid = (t: Tree) => {
  const values = inorderIds(t).map((id) => t.nodes[id]!.value);
  expect(values).toEqual([...new Set(sorted(values))]);
  expect(Object.keys(t.nodes)).toHaveLength(values.length);
  return values;
};

describe("binary search trees", () => {
  it("search, insert, remove and traverse correctly", () => {
    repeat(60, () => {
      const values = distinct(r, pickInt(r, 0, 9), 1, 20);
      expect(valid(buildTree(values))).toEqual(sorted(values));
      expect(last(traverseInOrder({ values })).output).toEqual(sorted(values));
      for (let target = 0; target <= 21; target++) {
        const has = values.includes(target);
        expect(last(searchTree({ values, target })).found).toBe(has);
        expect(valid(last(insertIntoTree({ values, target })))).toEqual(sorted([...new Set([...values, target])]));
        const cut = last(removeFromTree({ values, target }));
        expect(valid(cut)).toEqual(sorted(values.filter((v) => v !== target)));
        expect(cut.found).toBe(has);
      }
    });
  });
});

describe("graph traversal", () => {
  const distances = (g: Graph, start: number) => {
    const d = new Map([[start, 0]]);
    for (let changed = true; changed; ) {
      changed = false;
      for (const n of g.nodes) for (const m of neighbours(g, n)) {
        const via = (d.get(n) ?? Infinity) + 1;
        if (via < (d.get(m) ?? Infinity)) { d.set(m, via); changed = true; }
      }
    }
    return d;
  };
  const recursive = (g: Graph, n: number, seen: number[] = []): number[] => {
    if (seen.includes(n)) return seen;
    seen.push(n);
    for (const m of neighbours(g, n)) recursive(g, m, seen);
    return seen;
  };

  it("visits exactly the reachable nodes, in the right order", () => {
    const graphs = [readGraph("1-2, 2-3, 1-3, 4-5"), readGraph("7"), ...Array.from({ length: 100 }, () => randomGraph(r))];
    for (const g of graphs) {
      for (const start of g.nodes) {
        const d = distances(g, start);
        const wide = last(breadthFirst({ ...g, start })).order;
        expect(sorted(wide)).toEqual(sorted([...d.keys()]));
        const levels = wide.map((n) => d.get(n)!);
        expect(levels).toEqual(sorted(levels));
        expect(last(depthFirst({ ...g, start })).order).toEqual(recursive(g, start));
      }
    }
  });
});

describe("question bank", () => {
  const TREE = [40, 20, 60, 10, 30, 50, 70];
  const LIST = [12, 7, 30, 4, 19];
  const graph = readGraph("1-2, 1-3, 2-4, 3-5, 4-5");
  const zero = () => Array.from({ length: 5 }, (_, n) => n);
  const relinked = removeFromList({ values: LIST, target: 30 }).find((f) => f.relinked !== null)!;
  const both: Operation[] = [1, 2, 3, null, null, 4, null, null];
  const expected: Record<string, number | readonly number[]> = {
    "access-last-index": Math.max(...Array.from({ length: 20 }, (_, i) => i).filter((i) => last(accessArray({ values: Array(8).fill(1), index: i })).result !== null)),
    "access-address": Number(/= (\d+)/.exec(accessArray({ values: Array(9).fill(1), index: 5 })[1]!.description)![1]),
    "insert-moves": last(insertIntoArray({ values: LIST, index: 2, value: 50 })).moves,
    "insert-front-total": zero().slice(0, 4).reduce((n, len) => n + last(insertIntoArray({ values: Array(len).fill(1), index: 0, value: 1 })).moves, 0),
    "remove-moves": last(removeFromArray({ values: LIST, index: 1 })).moves,
    "remove-all-front": zero().reduce((n, len) => n + last(removeFromArray({ values: Array(len + 1).fill(1), index: 0 })).moves, 0),
    "stack-top": (() => { const f = last(runStack([4, 9, null, 6])); return f.slots[f.count - 1]!; })(),
    "stack-pops": last(runStack(both)).removed,
    "queue-front": (() => { const f = last(runQueue([4, 9, null, 6])); return f.slots[f.front]!; })(),
    "queue-order": last(runQueue(both)).removed,
    // Reaches front 3 with 4 values inside, then adds one more.
    "queue-wrap": runQueue([1, 2, 3, null, null, null, 4, 5, 6, 7, 8]).findLast((f) => f.touched !== null)!.touched!,
    "list-visit-count": last(searchList({ values: LIST, target: 4 })).visited,
    "list-insert-visits": last(insertIntoList({ values: LIST.slice(0, 4), position: 3, value: 50 })).visited,
    "list-insert-links": insertIntoList({ values: LIST, position: 2, value: 50 }).filter((f) => f.relinked !== null).length,
    "list-remove-link": relinked.nodes[relinked.relinked!]!.value,
    "bst-path": last(searchTree({ values: TREE, target: 50 })).path,
    "bst-chain": last(searchTree({ values: [10, 20, 30, 40, 50, 60], target: 60 })).comparisons,
    "bst-parent": last(insertIntoTree({ values: TREE, target: 35 })).path.at(-1)!,
    "bst-insert-compare": last(insertIntoTree({ values: TREE, target: 65 })).comparisons,
    "bst-successor": (() => { const f = last(removeFromTree({ values: TREE, target: 40 })); return f.nodes[f.root!]!.value; })(),
    "inorder-list": last(traverseInOrder({ values: [30, 50, 10, 40, 20] })).output,
    "inorder-visits": last(traverseInOrder({ values: distinct(r, 15) })).output.length,
    "bfs-order": last(breadthFirst({ ...graph, start: 1 })).order,
    "dfs-order": last(depthFirst({ ...graph, start: 1 })).order,
    "dfs-components": last(depthFirst({ ...readGraph("1-2, 2-3, 4-5"), start: 1 })).order.length,
  };
  const topics = LESSONS.filter((l) => l.subjectId === "dsa" && l.visualization === "structure");
  const mine = QUESTIONS.filter((q) => topics.some((t) => t.topicId === q.topicId));

  it("has every computed answer confirmed by the simulation engine", () => {
    const computed = mine.filter((q) => q.type === "numeric" || q.type === "sequence");
    expect(computed.map((q) => q.id).sort()).toEqual(Object.keys(expected).sort());
    for (const q of computed) if ("correct" in q) expect(q.correct, q.id).toEqual(expected[q.id]);
  });

  it("covers every lesson part, with working feedback on every listed mistake", () => {
    expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(QUESTIONS.length);
    for (const t of topics) for (const v of t.variants) {
      expect(SIMULATOR_IDS).toContain(v.id);
      expect(mine.filter((q) => q.variantId === v.id).length, v.id).toBe(4);
    }
    for (const q of mine) {
      const right = q.type === "mcq" ? q.correct : q.type === "boolean" ? String(q.correct) : correctAnswerText(q);
      expect(evaluate(q, right).status, q.id).toBe("correct");
      for (const m of q.mistakes) expect(evaluate(q, String(m.answer)), q.id).toEqual({ status: "incorrect", feedback: m.why });
      if (q.type === "mcq") expect(q.mistakes.length, q.id).toBe(q.options.length - 1);
    }
  });

  it("checks the claims about tree shapes", () => {
    const levels = (values: number[]) => Math.max(...values.map((target) => last(searchTree({ values, target })).comparisons));
    expect([[10, 20, 30, 40, 50, 60, 70], [70, 60, 50, 40, 30, 20, 10], [10, 70, 20, 60, 30, 50, 40], TREE].map(levels)).toEqual([7, 7, 7, 3]);
  });
});
