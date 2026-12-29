import type { Step } from "@/engine/simulation/types";
import { MAX_ABS } from "../array-input";
import { defineSimulator, distinct, pickInt, readList, readNumber, type NodeState, type Scene } from "../../simulator";

export const MAX_NODES = 7;

export interface ListNode {
  id: number;
  value: number;
  next: number | null;
}

export interface ListFrame extends Step {
  nodes: Readonly<Record<number, ListNode>>;
  head: number | null;
  /** Node ids in the main row, left to right. This is where they are drawn, not how they are linked. */
  row: readonly number[];
  /** A node held below the row, under the gap before this place in the row. */
  aside: { id: number; before: number } | null;
  tags: Readonly<Record<number, readonly string[]>>;
  states: Readonly<Record<number, NodeState>>;
  /** The node whose link has just changed. */
  relinked: number | null;
  /** Nodes looked at so far. */
  visited: number;
  /** Set on the last frame: the position found or changed, or -1. */
  result?: number;
}

const build = (values: readonly number[]) =>
  Object.fromEntries(values.map((value, id): [number, ListNode] => [id, { id, value, next: id + 1 < values.length ? id + 1 : null }])) as Record<number, ListNode>;

/** The values you meet by following the links from the head. */
export function valuesOf({ nodes, head }: Pick<ListFrame, "nodes" | "head">): number[] {
  const out: number[] = [];
  for (let at = head; at !== null; at = nodes[at]!.next) out.push(nodes[at]!.value);
  return out;
}

class Recorder {
  readonly frames: ListFrame[] = [];
  nodes: Record<number, ListNode>;
  head: number | null;
  row: number[];
  aside: ListFrame["aside"] = null;
  visited = 0;

  constructor(values: readonly number[]) {
    this.nodes = build(values);
    this.head = values.length ? 0 : null;
    this.row = values.map((_, i) => i);
  }
  link(id: number, next: number | null) {
    this.nodes = { ...this.nodes, [id]: { ...this.nodes[id]!, next } };
  }
  add(line: number, description: string, extra: Partial<Pick<ListFrame, "tags" | "states" | "relinked" | "prediction" | "result">> = {}) {
    this.frames.push({
      tags: {}, states: {}, relinked: null, ...extra,
      line, description, nodes: this.nodes, head: this.head, row: [...this.row], aside: this.aside, visited: this.visited,
    });
  }
}

export function searchList({ values, target }: { values: readonly number[]; target: number }): ListFrame[] {
  const r = new Recorder(values);
  r.add(0, r.head === null ? "The list is empty, so head is null." : `Look for ${target}. Start at the head.`);
  for (let at = r.head, position = 0; at !== null; position++) {
    const node: ListNode = r.nodes[at]!;
    r.visited++;
    const found = node.value === target;
    r.add(2, `Compare ${node.value} with ${target}.`, {
      tags: { [at]: ["current"] },
      states: { [at]: "active" },
      prediction: { prompt: "What happens next?", options: ["Return this node", node.next === null ? "Follow the link to null" : "Follow the link to the next node"], answer: found ? 0 : 1 },
    });
    if (found) {
      r.add(2, `Found ${target} at position ${position}.`, { tags: { [at]: ["current"] }, states: { [at]: "done" }, result: position });
      return r.frames;
    }
    if (node.next !== null) r.add(3, `${node.value} is not ${target}. Follow its link.`, { tags: { [node.next]: ["current"] } });
    at = node.next;
  }
  r.add(4, `current is null, so the whole list has been checked. ${target} is not there.`, { result: -1 });
  return r.frames;
}

export function insertIntoList({ values, position, value }: { values: readonly number[]; position: number; value: number }): ListFrame[] {
  const r = new Recorder(values);
  const fresh = values.length;
  r.nodes = { ...r.nodes, [fresh]: { id: fresh, value, next: null } };
  r.aside = { id: fresh, before: position };
  const mine = { [fresh]: "new" as const };
  r.add(0, `Make a new node that holds ${value}. Nothing points to it yet.`, { states: mine, tags: { [fresh]: ["new"] } });

  if (position === 0) {
    r.add(1, "Position 0 is the front, so the head has to change.", {
      states: mine, tags: { [fresh]: ["new"] },
      prediction: { prompt: "Which link is set first?", options: ["new.next = head", "head = new"], answer: 0 },
    });
    r.link(fresh, r.head);
    r.add(1, "Point the new node at the old head first. Changing head first would lose the rest of the list.", { states: mine, tags: { [fresh]: ["new"] }, relinked: fresh });
    r.head = fresh;
  } else {
    let prev = r.head!;
    r.visited++;
    r.add(2, `Start at the head. The new node goes after position ${position - 1}.`, { states: { ...mine, [prev]: "active" }, tags: { [fresh]: ["new"], [prev]: ["prev"] } });
    for (let i = 1; i < position; i++) {
      prev = r.nodes[prev]!.next!;
      r.visited++;
      r.add(2, `Move prev to position ${i}.`, { states: { ...mine, [prev]: "active" }, tags: { [fresh]: ["new"], [prev]: ["prev"] } });
    }
    const shown = { states: { ...mine, [prev]: "active" as const }, tags: { [fresh]: ["new"], [prev]: ["prev"] } };
    r.add(3, "prev is the node before the gap.", { ...shown, prediction: { prompt: "Which link is set first?", options: ["prev.next = new", "new.next = prev.next"], answer: 1 } });
    r.link(fresh, r.nodes[prev]!.next);
    r.add(3, r.nodes[fresh]!.next === null ? "prev was the last node, so the new node points to null." : `Point the new node at ${r.nodes[r.nodes[fresh]!.next!]!.value}, the node after the gap.`, { ...shown, relinked: fresh });
    r.link(prev, fresh);
    r.add(4, "Now point prev at the new node.", { ...shown, relinked: prev });
  }
  r.aside = null;
  r.row.splice(position, 0, fresh);
  r.add(position === 0 ? 1 : 4, `${value} is in the list at position ${position}. No other node moved in memory.`, { states: mine, result: position });
  return r.frames;
}

export function removeFromList({ values, target }: { values: readonly number[]; target: number }): ListFrame[] {
  const r = new Recorder(values);
  let prev: number | null = null;
  let current = r.head;
  let position = 0;
  const tags = () => ({ ...(prev === null ? {} : { [prev]: ["prev"] }), ...(current === null ? {} : { [current]: ["current"] }) });
  r.add(0, `Remove the first ${target}. prev starts as null and current at the head.`, { tags: tags() });
  while (current !== null) {
    const node: ListNode = r.nodes[current]!;
    r.visited++;
    const found = node.value === target;
    r.add(1, `Is ${node.value} the value to remove?`, {
      tags: tags(), states: { [current]: "active" },
      prediction: { prompt: "What happens next?", options: ["Move both pointers on", "Remove this node"], answer: found ? 1 : 0 },
    });
    if (found) break;
    prev = current;
    current = node.next;
    position++;
    if (current !== null) r.add(2, `${node.value} is not ${target}, so move on.`, { tags: tags() });
  }
  if (current === null) {
    r.add(3, `current is null. ${target} is not in the list, so nothing changes.`, { result: -1 });
    return r.frames;
  }
  const after = r.nodes[current]!.next;
  if (prev === null) {
    r.head = after;
    r.add(4, "There is no node before it, so head moves to the next node.", { tags: tags(), states: { [current]: "out" } });
  } else {
    r.link(prev, after);
    r.add(5, `Point ${r.nodes[prev]!.value} at ${after === null ? "null" : r.nodes[after]!.value}, which skips the node holding ${target}.`, { tags: tags(), states: { [current]: "out" }, relinked: prev });
  }
  r.row = r.row.filter((id) => id !== current);
  r.add(prev === null ? 4 : 5, `Nothing points to ${target} any more, so its memory can be freed.`, { result: position });
  return r.frames;
}

const GAP = 88;
/** Leaves room for pointer names above the first node. */
const LEFT = 62;
const HALF = 24;
const ROW_Y = 90;
const ASIDE_Y = 200;

function draw(f: ListFrame): Scene {
  const at = new Map<number, readonly [number, number]>(f.row.map((id, i) => [id, [LEFT + i * GAP, ROW_Y]]));
  if (f.aside) at.set(f.aside.id, [Math.max(LEFT, LEFT + (f.aside.before - 0.5) * GAP), ASIDE_Y]);
  const end = LEFT + f.row.length * GAP;
  const shown = [...at.keys()];
  return {
    width: Math.max(360, end + 48),
    height: 240,
    nodes: shown.map((id) => ({
      key: String(id),
      x: at.get(id)![0],
      y: at.get(id)![1],
      label: String(f.nodes[id]!.value),
      state: f.states[id] ?? "idle",
      shape: "box" as const,
      tags: [...(f.head === id ? ["head"] : []), ...(f.tags[id] ?? [])],
    })),
    edges: shown.flatMap((id) => {
      const { next } = f.nodes[id]!;
      const [x, y] = at.get(id)!;
      const state = f.relinked === id ? ("active" as const) : f.states[id] === "out" ? ("out" as const) : ("idle" as const);
      const base = { key: `next-${id}`, state, arrow: true };
      // A new node has no link worth showing until one is set.
      if (next === null) return f.aside?.id === id ? [] : [{ ...base, from: [x + HALF, y] as const, to: [end - 22, ROW_Y] as const, ...(end - x > GAP * 1.5 ? { bend: 60 } : {}) }];
      const [nx, ny] = at.get(next)!;
      if (y !== ny) return [y > ny ? { ...base, from: [x + HALF, y - 8] as const, to: [nx, ny + HALF + 2] as const } : { ...base, from: [x, y + HALF] as const, to: [nx - HALF - 2, ny] as const }];
      return [{ ...base, from: [x + HALF, y] as const, to: [nx - HALF - 2, ny] as const, ...(nx - x > GAP * 1.5 ? { bend: 60 } : {}) }];
    }),
    texts: [{ key: "null", x: end, y: ROW_Y + 5, text: f.row.length === 0 && f.head === null ? "head is null" : "null" }],
  };
}

const describe = (f: ListFrame) => `Linked list: ${[...valuesOf(f), "null"].join(" to ")}.`;
const counts = (f: ListFrame) => [["Nodes visited", f.visited]] as const;
const LIST = { label: "Your list", help: `Up to ${MAX_NODES} whole numbers from -${MAX_ABS} to ${MAX_ABS}, separated by commas.` };
const ACTIVE = { state: "active", text: "Being looked at" } as const;

export const LIST_SIMULATORS = {
  "list-search": defineSimulator({
    pseudocode: ["current = head", "while current is not null", "  if current.value == target: return current", "  current = current.next", "return not found"],
    fields: [LIST, { label: "Look for", help: "One whole number." }],
    presets: [
      { label: "Value is there", values: ["12, 7, 30, 4, 19", "4"] },
      { label: "Value is missing", values: ["12, 7, 30, 4, 19", "5"] },
      { label: "Empty list", values: ["", "5"] },
    ],
    random: (r) => {
      const values = distinct(r, pickInt(r, 4, 7));
      return [values.join(", "), String(values[pickInt(r, 0, values.length - 1)])];
    },
    legend: [ACTIVE, { state: "done", text: "Found" }],
    read: (v) => ({ values: readList(v, 0, MAX_NODES), target: readNumber(v, 1) }),
    simulate: searchList,
    draw, describe, counts,
  }),
  "list-insert": defineSimulator({
    pseudocode: ["new = node(value)", "if p == 0: new.next = head, head = new", "else: prev = the node at position p-1", "  new.next = prev.next", "  prev.next = new"],
    fields: [LIST, { label: "Position", help: "0 is the front. The length of the list is the end." }, { label: "Value to insert", help: `From -${MAX_ABS} to ${MAX_ABS}.` }],
    presets: [
      { label: "In the middle", values: ["12, 7, 30, 4", "2", "50"] },
      { label: "At the front", values: ["12, 7, 30, 4", "0", "50"] },
      { label: "At the end", values: ["12, 7, 30, 4", "4", "50"] },
    ],
    random: (r) => {
      const n = pickInt(r, 3, 6);
      return [distinct(r, n).join(", "), String(pickInt(r, 0, n)), String(pickInt(r, 61, 99))];
    },
    legend: [ACTIVE, { state: "new", text: "New node" }],
    read: (v) => {
      const values = readList(v, 0, MAX_NODES);
      return { values, position: readNumber(v, 1, 0, values.length), value: readNumber(v, 2) };
    },
    simulate: insertIntoList,
    draw, describe, counts,
  }),
  "list-remove": defineSimulator({
    pseudocode: ["prev = null, current = head", "while current is not null and current.value ≠ target", "  prev = current, current = current.next", "if current is null: return not found", "if prev is null: head = current.next", "else: prev.next = current.next"],
    fields: [LIST, { label: "Value to remove", help: "Only the first match is removed." }],
    presets: [
      { label: "In the middle", values: ["12, 7, 30, 4, 19", "30"] },
      { label: "First node", values: ["12, 7, 30, 4, 19", "12"] },
      { label: "Value is missing", values: ["12, 7, 30, 4, 19", "5"] },
    ],
    random: (r) => {
      const values = distinct(r, pickInt(r, 4, 7));
      return [values.join(", "), String(values[pickInt(r, 0, values.length - 1)])];
    },
    legend: [ACTIVE, { state: "out", text: "Being removed" }],
    read: (v) => ({ values: readList(v, 0, MAX_NODES), target: readNumber(v, 1) }),
    simulate: removeFromList,
    draw, describe, counts,
  }),
};
