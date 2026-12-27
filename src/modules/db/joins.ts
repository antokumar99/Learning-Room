import type { Step } from "@/engine/simulation/types";
import { MAX_ABS } from "../dsa/array-input";
import { FieldError, defineSimulator, listText, pickInt, readList, type NodeState, type Scene } from "../simulator";

const MAX_LEFT = 6;
const MAX_RIGHT = 8;
export const BUCKETS = 4;

/** A row, known by its join key. `id` tells apart rows with the same key. */
export interface Row {
  id: number;
  key: number;
}

export interface JoinStep extends Step {
  left: readonly Row[];
  right: readonly Row[];
  /** Ids of the rows in use. */
  l: number | null;
  r: number | null;
  /** Hash join only: the left rows in each bucket. */
  buckets: readonly (readonly Row[])[] | null;
  bucket: number | null;
  comparisons: number;
  /** Pairs of row ids that have been joined, in order. */
  output: readonly (readonly [left: number, right: number, key: number])[];
}

interface Input {
  left: readonly number[];
  right: readonly number[];
}

const rows = (keys: readonly number[]): Row[] => keys.map((key, id) => ({ id, key }));
export const hash = (key: number) => key % BUCKETS;
const JOIN = ["Join the two rows", "No match, move on"] as const;

function recorder(input: Input) {
  const state = { left: rows(input.left) as readonly Row[], right: rows(input.right) as readonly Row[], buckets: null as JoinStep["buckets"], comparisons: 0, output: [] as JoinStep["output"][number][] };
  const frames: JoinStep[] = [];
  const add = (line: number, description: string, extra: Partial<Pick<JoinStep, "l" | "r" | "bucket" | "prediction">> = {}) =>
    frames.push({ l: null, r: null, bucket: null, ...extra, line, description, ...state, output: [...state.output] });
  const join = (a: Row, b: Row) => state.output.push([a.id, b.id, a.key]);
  const done = (line: number) => add(line, `Done: ${state.output.length} joined ${state.output.length === 1 ? "row" : "rows"} after ${state.comparisons} comparisons.`);
  return { state, frames, add, join, done };
}

export function nestedLoopJoin(input: Input): JoinStep[] {
  const { state, frames, add, join, done } = recorder(input);
  add(0, "Compare every row of the left table with every row of the right table.");
  for (const a of state.left) {
    for (const b of state.right) {
      state.comparisons++;
      const same = a.key === b.key;
      add(2, `Compare ${a.key} with ${b.key}.`, { l: a.id, r: b.id, prediction: { prompt: "What happens next?", options: JOIN, answer: same ? 0 : 1 } });
      if (!same) continue;
      join(a, b);
      add(3, `Both are ${a.key}, so the two rows are joined.`, { l: a.id, r: b.id });
    }
  }
  done(0);
  return frames;
}

export function hashJoin(input: Input): JoinStep[] {
  const { state, frames, add, join, done } = recorder(input);
  const buckets: Row[][] = Array.from({ length: BUCKETS }, () => []);
  const show = () => (state.buckets = buckets.map((b) => [...b]));
  show();
  add(0, `First put the left rows into ${BUCKETS} buckets, by the remainder after dividing the key by ${BUCKETS}.`);
  for (const a of state.left) {
    const h = hash(a.key);
    buckets[h]!.push(a);
    show();
    add(1, `${a.key} mod ${BUCKETS} = ${h}, so ${a.key} goes into bucket ${h}.`, { l: a.id, bucket: h });
  }
  add(2, "Now go through the right table once. Each row only has to look in one bucket.");
  for (const b of state.right) {
    const h = hash(b.key);
    add(3, `${b.key} mod ${BUCKETS} = ${h}. Look in bucket ${h}${buckets[h]!.length === 0 ? ", which is empty. There is no match" : ""}.`, { r: b.id, bucket: h });
    for (const a of buckets[h]!) {
      state.comparisons++;
      const same = a.key === b.key;
      add(4, `Compare ${b.key} with ${a.key} in the bucket.`, { l: a.id, r: b.id, bucket: h, prediction: { prompt: "What happens next?", options: JOIN, answer: same ? 0 : 1 } });
      if (!same) continue;
      join(a, b);
      add(4, `Both are ${b.key}, so the two rows are joined.`, { l: a.id, r: b.id, bucket: h });
    }
  }
  done(2);
  return frames;
}

export function mergeJoin(input: Input): JoinStep[] {
  const { state, frames, add, join, done } = recorder(input);
  add(0, "Both tables have to be sorted by the join key first.");
  const sort = (list: readonly Row[]) => [...list].sort((a, b) => a.key - b.key || a.id - b.id);
  state.left = sort(state.left);
  state.right = sort(state.right);
  add(0, "Now both are sorted. Put one pointer at the start of each table.", { l: state.left[0]?.id ?? null, r: state.right[0]?.id ?? null });
  let i = 0;
  let j = 0;
  while (i < state.left.length && j < state.right.length) {
    const [a, b] = [state.left[i]!, state.right[j]!];
    state.comparisons++;
    add(1, `Compare ${a.key} with ${b.key}.`, {
      l: a.id, r: b.id, prediction: { prompt: "What happens next?", options: ["Move the left pointer", "Join the two rows", "Move the right pointer"], answer: a.key === b.key ? 1 : a.key < b.key ? 0 : 2 },
    });
    if (a.key < b.key) {
      i++;
      add(2, `${a.key} is smaller. The right table has nothing smaller left, so ${a.key} has no further match. Move the left pointer.`, { l: state.left[i]?.id ?? null, r: b.id });
    } else if (a.key > b.key) {
      j++;
      add(3, `${b.key} is smaller, so no left row can match it any more. Move the right pointer.`, { l: a.id, r: state.right[j]?.id ?? null });
    } else {
      // The right pointer stays at the first equal row, in case the next left row has the same key.
      for (let k = j; k < state.right.length; k++) {
        const c = state.right[k]!;
        if (k > j) state.comparisons++;
        if (c.key !== a.key) break;
        join(a, c);
        add(4, `${k > j ? `The next right row is ${c.key} as well` : `Both are ${a.key}`}, so join the two rows.`, { l: a.id, r: c.id });
      }
      i++;
      add(4, `All right rows with ${a.key} are joined to this left row. Move the left pointer.`, { l: state.left[i]?.id ?? null, r: b.id });
    }
  }
  done(1);
  return frames;
}

const CELL = 50;

function draw(f: JoinStep): Scene {
  const width = Math.max(460, 40 + Math.max(f.left.length, f.right.length) * CELL);
  const x = (i: number, count: number) => width / 2 + (i - (count - 1) / 2) * CELL;
  const bottom = f.buckets ? 295 : 205;
  const joinedLeft = new Set(f.output.map((o) => o[0]));
  const joinedRight = new Set(f.output.map((o) => o[1]));
  const state = (on: boolean, joined: boolean): NodeState => (on ? "active" : joined ? "done" : "idle");
  const place = new Map([
    ...f.left.map((row, i): [string, number] => [`l${row.id}`, x(i, f.left.length)]),
    ...f.right.map((row, i): [string, number] => [`r${row.id}`, x(i, f.right.length)]),
  ]);
  const bucketX = (i: number) => width / 2 + (i - (BUCKETS - 1) / 2) * 112;
  const keys = f.output.map((o) => o[2]);
  return {
    width,
    height: bottom + 90,
    nodes: [
      ...f.left.map((row) => ({ key: `l${row.id}`, x: place.get(`l${row.id}`)!, y: 70, label: String(row.key), state: state(f.l === row.id, joinedLeft.has(row.id)), shape: "box" as const })),
      ...f.right.map((row) => ({ key: `r${row.id}`, x: place.get(`r${row.id}`)!, y: bottom, label: String(row.key), state: state(f.r === row.id, joinedRight.has(row.id)), shape: "box" as const })),
      ...(f.buckets ?? []).map((b, i) => ({ key: `b${i}`, x: bucketX(i), y: 185, width: 104, label: b.length > 3 ? `${b.slice(0, 2).map((v) => v.key).join(" ")} +${b.length - 2}` : b.map((v) => v.key).join(" "), state: f.bucket === i ? ("new" as const) : ("idle" as const), shape: "box" as const, tags: [`bucket ${i}`] })),
    ],
    edges: f.buckets
      ? [
          ...(f.bucket !== null && f.r === null && f.l !== null ? [{ key: "in", from: [place.get(`l${f.l}`)!, 94] as const, to: [bucketX(f.bucket), 144] as const, state: "active" as const, arrow: true }] : []),
          ...(f.bucket !== null && f.r !== null ? [{ key: "look", from: [place.get(`r${f.r}`)!, bottom - 24] as const, to: [bucketX(f.bucket), 211] as const, state: "active" as const, arrow: true }] : []),
        ]
      : f.output.map(([a, b]) => ({ key: `${a}-${b}`, from: [place.get(`l${a}`)!, 94] as const, to: [place.get(`r${b}`)!, bottom - 24] as const, state: "done" as const, arrow: false })),
    texts: [
      { key: "left", x: width / 2, y: 28, text: "Left table" },
      { key: "right", x: width / 2, y: bottom + 46, text: "Right table" },
      { key: "out", x: width / 2, y: bottom + 76, text: `Joined keys: ${keys.length > 12 ? `${keys.length} so far, latest ` : ""}${listText(keys.slice(-12))}` },
    ],
  };
}

const describe = (f: JoinStep) =>
  `Left table: ${listText(f.left.map((x) => x.key))}. Right table: ${listText(f.right.map((x) => x.key))}.${f.buckets ? ` Buckets: ${f.buckets.map((b, i) => `${i} holds ${listText(b.map((x) => x.key))}`).join(", ")}.` : ""} Joined keys: ${listText(f.output.map((o) => o[2]))}.`;

function read(values: readonly string[]): Input {
  const [left, right] = [readList(values, 0, MAX_LEFT), readList(values, 1, MAX_RIGHT)];
  if (left.some((x) => x < 0)) throw new FieldError(0, `Keys go from 0 to ${MAX_ABS}.`);
  if (right.some((x) => x < 0)) throw new FieldError(1, `Keys go from 0 to ${MAX_ABS}.`);
  return { left, right };
}

export const randomKeys = (r: () => number, count: number, max = 9) => Array.from({ length: count }, () => pickInt(r, 1, max));

const FIELDS = [
  { label: "Left table keys", help: `The join key of each row, such as customer ids. Up to ${MAX_LEFT}, from 0 to ${MAX_ABS}.` },
  { label: "Right table keys", help: `Up to ${MAX_RIGHT}. The same key may appear several times.` },
];
const PRESETS = [
  { label: "Customers and orders", values: ["3, 1, 4, 2", "1, 4, 1, 3, 6"] },
  { label: "Repeats on both sides", values: ["2, 5, 2", "2, 7, 2, 5"] },
  { label: "No matches", values: ["1, 3, 5", "2, 4, 6"] },
];
const simulator = (pseudocode: readonly string[], simulate: (input: Input) => JoinStep[], hashed = false) =>
  defineSimulator({
    pseudocode, fields: FIELDS, presets: PRESETS, read, simulate, draw, describe,
    random: (r) => [randomKeys(r, pickInt(r, 3, 5)).join(", "), randomKeys(r, pickInt(r, 4, 6)).join(", ")],
    legend: [{ state: "active", text: "In use now" }, { state: "done", text: "Joined" }, ...(hashed ? [{ state: "new", text: "Bucket in use" } as const] : [])],
    counts: (f: JoinStep) => [["Comparisons", f.comparisons], ["Joined rows", f.output.length]] as const,
  });

export const JOIN_SIMULATORS = {
  "nested-loop": simulator(["for each row in the left table:", "  for each row in the right table:", "    compare the keys", "    equal: join the rows"], nestedLoopJoin),
  "hash-join": simulator(["for each left row:", "  put it in bucket hash(key)", "for each right row:", "  look in bucket hash(key)", "  equal keys: join the rows"], hashJoin, true),
  "merge-join": simulator(["sort both tables by the key", "compare the two current rows", "  left smaller: move left", "  right smaller: move right", "  equal: join all with this key"], mergeJoin),
};
