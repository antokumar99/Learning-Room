import type { Step } from "@/engine/simulation/types";
import { MAX_ABS } from "../array-input";
import { defineSimulator, distinct, pickInt, readList, readNumber, type NodeState, type Scene } from "../../simulator";

export const MAX_VALUES = 10;
/** Made-up but realistic: a 4-byte integer array starting at address 1000. */
export const START_ADDRESS = 1000;
export const ITEM_SIZE = 4;

export interface ArrayFrame extends Step {
  cells: readonly (number | null)[];
  states: Readonly<Record<number, NodeState>>;
  tags: Readonly<Record<number, string>>;
  /** Values copied to a neighbouring place so far. */
  moves: number;
  /** Set on the last frame: the value read, or null if the index was refused. */
  result?: number | null;
}

interface Input {
  values: readonly number[];
  index: number;
  value: number;
}

const refuse = (cells: ArrayFrame["cells"], index: number, valid: string): ArrayFrame => ({
  cells, states: {}, tags: {}, moves: 0, line: 0, result: null,
  description: `Index ${index} is out of range. ${valid} Nothing is read or changed.`,
});

export function accessArray({ values, index }: Omit<Input, "value">): ArrayFrame[] {
  const inside = index >= 0 && index < values.length;
  const base = { cells: values, tags: {}, moves: 0 };
  const frames: ArrayFrame[] = [
    {
      ...base, states: {}, line: 0,
      description: `Read the value at index ${index}. First check that the index exists.`,
      prediction: { prompt: `Is ${index} a valid index?`, options: ["Yes", "No"], answer: inside ? 0 : 1 },
    },
  ];
  if (!inside) return [...frames, refuse(values, index, values.length ? `This array has indices 0 to ${values.length - 1}.` : "This array is empty.")];
  const address = START_ADDRESS + index * ITEM_SIZE;
  const states = { [index]: "active" as const };
  return [
    ...frames,
    { ...base, states, line: 1, description: `The address is ${START_ADDRESS} + ${index} × ${ITEM_SIZE} = ${address}. No other value has to be looked at.` },
    { ...base, states: { [index]: "done" }, line: 2, result: values[index]!, description: `Read ${values[index]} from address ${address}.` },
  ];
}

export function insertIntoArray({ values, index, value }: Input): ArrayFrame[] {
  const n = values.length;
  const cells: (number | null)[] = [...values, null];
  let moves = 0;
  const frames: ArrayFrame[] = [];
  const add = (line: number, description: string, extra: Partial<ArrayFrame> = {}) =>
    frames.push({ states: {}, tags: {}, ...extra, line, description, cells: [...cells], moves });

  add(0, `Insert ${value} at index ${index}. The array holds ${n} ${n === 1 ? "value" : "values"} and has room for one more.`);
  if (index < 0 || index > n) return [...frames, refuse(values, index, `A new value can go at index 0 to ${n}.`)];
  for (let j = n - 1; j >= index - 1; j--) {
    const shift = j >= index;
    add(1, shift ? `Index ${j} is not before ${index}, so its value must move out of the way.` : `Every value from index ${index} on has moved.`, {
      states: shift ? { [j]: "active" } : { [index]: "out" },
      tags: shift ? { [j]: "j" } : {},
      prediction: { prompt: "What happens next?", options: ["Copy one value to the right", `Write ${value} at index ${index}`], answer: shift ? 0 : 1 },
    });
    if (!shift) break;
    cells[j + 1] = cells[j]!;
    moves++;
    add(2, `Copy ${cells[j]} from index ${j} to index ${j + 1}.`, { states: { [j]: "out", [j + 1]: "active" }, tags: { [j]: "j" } });
  }
  cells[index] = value;
  add(3, `Write ${value} at index ${index}. ${moves} ${moves === 1 ? "value" : "values"} had to move.`, { states: { [index]: "new" } });
  return frames;
}

export function removeFromArray({ values, index }: Omit<Input, "value">): ArrayFrame[] {
  const n = values.length;
  const cells: (number | null)[] = [...values];
  let moves = 0;
  const frames: ArrayFrame[] = [];
  const add = (line: number, description: string, extra: Partial<ArrayFrame> = {}) =>
    frames.push({ states: {}, tags: {}, ...extra, line, description, cells: [...cells], moves });

  add(0, `Remove the value at index ${index}.`);
  if (index < 0 || index >= n) return [...frames, refuse(values, index, n ? `This array has indices 0 to ${n - 1}.` : "This array is empty.")];
  for (let j = index + 1; j <= n; j++) {
    const shift = j < n;
    add(1, shift ? `Index ${j} is after the gap, so its value must move left.` : "Every later value has moved. The last place holds a leftover copy.", {
      states: shift ? { [j]: "active", [j - 1]: "out" } : { [n - 1]: "out" },
      tags: shift ? { [j]: "j" } : {},
      prediction: { prompt: "What happens next?", options: ["Copy one value to the left", "Reduce the length by one"], answer: shift ? 0 : 1 },
    });
    if (!shift) break;
    cells[j - 1] = cells[j]!;
    moves++;
    add(2, `Copy ${cells[j]} from index ${j} to index ${j - 1}.`, { states: { [j]: "out", [j - 1]: "active" }, tags: { [j]: "j" } });
  }
  cells[n - 1] = null;
  add(3, `The array now holds ${n - 1} ${n - 1 === 1 ? "value" : "values"}. ${moves} ${moves === 1 ? "value" : "values"} had to move.`);
  return frames;
}

const CELL = 56;

const draw = (addresses: boolean) => (f: ArrayFrame): Scene => ({
  width: Math.max(320, f.cells.length * CELL + 40),
  height: 170,
  edges: [],
  nodes: f.cells.map((v, i) => ({
    key: String(i),
    x: 20 + CELL / 2 + i * CELL,
    y: 80,
    label: v === null ? "" : String(v),
    state: f.states[i] ?? (v === null ? "out" : "idle"),
    shape: "box" as const,
    ...(f.tags[i] ? { tags: [f.tags[i]] } : {}),
    below: addresses ? `${START_ADDRESS + i * ITEM_SIZE}` : String(i),
  })),
  texts: [
    ...(f.cells.length === 0 ? [{ key: "empty", x: 160, y: 85, text: "The array is empty." }] : []),
    { key: "note", x: Math.max(320, f.cells.length * CELL + 40) / 2, y: 155, text: addresses ? "Address of each value" : "Index" },
  ],
});
const describe = (f: ArrayFrame) => `Array: ${listText(f.cells)}.`;
const listText = (cells: ArrayFrame["cells"]) => (cells.length ? cells.map((c) => c ?? "empty").join(", ") : "empty");
const counts = (f: ArrayFrame) => [["Values moved", f.moves]] as const;

const LIST = { label: "Your array", help: `Up to ${MAX_VALUES} whole numbers from -${MAX_ABS} to ${MAX_ABS}, separated by commas.` };
const INDEX = { label: "Index", help: "Counting starts at 0." };
const ACTIVE = { state: "active", text: "In use now" } as const;

export const ARRAY_SIMULATORS = {
  "array-access": defineSimulator({
    pseudocode: ["if i < 0 or i ≥ n: error", "address = start + i × size", "return the value at address"],
    fields: [LIST, INDEX],
    presets: [
      { label: "In the middle", values: ["12, 7, 30, 4, 19, 25", "3"] },
      { label: "First value", values: ["12, 7, 30, 4, 19, 25", "0"] },
      { label: "Past the end", values: ["12, 7, 30, 4, 19, 25", "6"] },
    ],
    random: (r) => {
      const n = pickInt(r, 4, 9);
      return [distinct(r, n).join(", "), String(pickInt(r, 0, n - 1))];
    },
    legend: [ACTIVE, { state: "done", text: "Value read" }],
    read: (v) => ({ values: readList(v, 0, MAX_VALUES), index: readNumber(v, 1) }),
    simulate: accessArray,
    draw: draw(true),
    describe,
    counts: (f: ArrayFrame) => [["Values read", f.result == null ? 0 : 1]] as const,
  }),
  "array-insert": defineSimulator({
    pseudocode: ["if i < 0 or i > n: error", "for j from n-1 down to i", "  a[j+1] = a[j]", "a[i] = value, n = n + 1"],
    fields: [LIST, INDEX, { label: "Value to insert", help: `From -${MAX_ABS} to ${MAX_ABS}.` }],
    presets: [
      { label: "In the middle", values: ["12, 7, 30, 4, 19", "2", "50"] },
      { label: "At the front", values: ["12, 7, 30, 4, 19", "0", "50"] },
      { label: "At the end", values: ["12, 7, 30, 4, 19", "5", "50"] },
      { label: "Out of range", values: ["12, 7, 30, 4, 19", "8", "50"] },
    ],
    random: (r) => {
      const n = pickInt(r, 4, 8);
      return [distinct(r, n).join(", "), String(pickInt(r, 0, n)), String(pickInt(r, 61, 99))];
    },
    legend: [ACTIVE, { state: "out", text: "Free, or an old copy" }, { state: "new", text: "New value" }],
    read: (v) => ({ values: readList(v, 0, MAX_VALUES), index: readNumber(v, 1), value: readNumber(v, 2) }),
    simulate: insertIntoArray,
    draw: draw(false),
    describe,
    counts,
  }),
  "array-remove": defineSimulator({
    pseudocode: ["if i < 0 or i ≥ n: error", "for j from i+1 to n-1", "  a[j-1] = a[j]", "n = n - 1"],
    fields: [LIST, INDEX],
    presets: [
      { label: "In the middle", values: ["12, 7, 30, 4, 19, 25", "2"] },
      { label: "First value", values: ["12, 7, 30, 4, 19, 25", "0"] },
      { label: "Last value", values: ["12, 7, 30, 4, 19, 25", "5"] },
    ],
    random: (r) => {
      const n = pickInt(r, 4, 9);
      return [distinct(r, n).join(", "), String(pickInt(r, 0, n - 1))];
    },
    legend: [ACTIVE, { state: "out", text: "Free, or an old copy" }],
    read: (v) => ({ values: readList(v, 0, MAX_VALUES), index: readNumber(v, 1) }),
    simulate: removeFromArray,
    draw: draw(false),
    describe,
    counts,
  }),
};
