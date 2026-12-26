import type { Step } from "@/engine/simulation/types";
import { MAX_ABS } from "../dsa/array-input";
import { FieldError, defineSimulator, distinct, listText, pickInt, readList, readNumber, type NodeState, type Scene } from "../simulator";

/* ---------- Reading a table page by page ---------- */

export const ROWS_PER_PAGE = 4;
const MAX_ROWS = 24;

export interface ScanStep extends Step {
  pages: readonly (readonly number[])[];
  read: number;
  current: number | null;
  /** The page with the row, or -1 when every page has been read. Null until the end. */
  found: number | null;
}

export function scanTable({ rows, target }: { rows: readonly number[]; target: number }): ScanStep[] {
  const pages = Array.from({ length: Math.ceil(rows.length / ROWS_PER_PAGE) }, (_, i) => rows.slice(i * ROWS_PER_PAGE, (i + 1) * ROWS_PER_PAGE));
  const frames: ScanStep[] = [];
  const add = (line: number, description: string, extra: Partial<ScanStep> = {}) => frames.push({ pages, read: 0, current: null, found: null, ...extra, line, description });
  add(0, `Find the row with id ${target}. The table has ${rows.length} rows in ${pages.length} ${pages.length === 1 ? "page" : "pages"}, in no particular order.`);
  for (const [i, page] of pages.entries()) {
    const here = page.includes(target);
    add(1, `Read page ${i + 1} from disk and look at its rows.`, {
      read: i + 1, current: i, prediction: { prompt: "What happens next?", options: ["Return the row", i + 1 < pages.length ? "Read the next page" : "Give up"], answer: here ? 0 : 1 },
    });
    if (here) {
      add(2, `Row ${target} is on page ${i + 1}. ${i + 1} ${i === 0 ? "page was" : "pages were"} read.`, { read: i + 1, current: i, found: i });
      return frames;
    }
  }
  add(3, `Every page has been read. There is no row ${target}.`, { read: pages.length, found: -1 });
  return frames;
}

function drawScan(f: ScanStep): Scene {
  const at = (i: number) => ({ x: 120 + (i % 2) * 200, y: 55 + Math.floor(i / 2) * 85 });
  return {
    width: 440,
    height: Math.max(190, at(f.pages.length - 1).y + 60),
    edges: [],
    nodes: f.pages.map((page, i) => ({
      key: String(i), ...at(i), width: 160, label: page.join(" "), shape: "box" as const, tags: [`page ${i + 1}`],
      state: f.found === i ? ("done" as const) : f.current === i ? ("active" as const) : i < f.read ? ("out" as const) : ("idle" as const),
    })),
    texts: f.pages.length === 0 ? [{ key: "empty", x: 220, y: 90, text: "The table is empty." }] : [],
  };
}

/* ---------- B+ tree ---------- */

/** A node fits on one page. Small here, so that splits are easy to see. */
export const MAX_KEYS = 3;
export const MAX_TREE = 12;

export interface PageNode {
  id: number;
  keys: readonly number[];
  /** Empty for a leaf. */
  children: readonly number[];
  /** The next leaf to the right. */
  next: number | null;
}

export interface BTree {
  nodes: Readonly<Record<number, PageNode>>;
  root: number;
}

export interface BTreeStep extends Step, BTree {
  states: Readonly<Record<number, NodeState>>;
  /** Pages read so far, by id. */
  path: readonly number[];
  output: readonly number[];
  /** Set on the last step of a search. */
  found?: boolean;
}

/** Which child to follow. A key equal to a separator is found on its right. */
export const childFor = (keys: readonly number[], key: number) => keys.filter((k) => k <= key).length;
const isLeaf = (n: PageNode) => n.children.length === 0;
const keysText = (keys: readonly number[]) => (keys.length ? keys.join(", ") : "nothing");

function options(keys: readonly number[]): string[] {
  return [`Below ${keys[0]}`, ...keys.slice(1).map((k, i) => `From ${keys[i]} to below ${k}`), `${keys.at(-1)} or more`];
}

class Recorder {
  readonly frames: BTreeStep[] = [];
  path: number[] = [];
  output: number[] = [];
  constructor(public tree: BTree) {}
  node = (id: number) => this.tree.nodes[id]!;
  put(node: PageNode) {
    this.tree = { ...this.tree, nodes: { ...this.tree.nodes, [node.id]: node } };
  }
  add(line: number, description: string, states: BTreeStep["states"] = {}, extra: Partial<Pick<BTreeStep, "prediction" | "found">> = {}) {
    this.frames.push({ ...extra, line, description, ...this.tree, states, path: [...this.path], output: [...this.output] });
  }
  /** Go down to the leaf where `key` belongs. */
  descend(key: number): number {
    let at = this.tree.root;
    for (;;) {
      this.path.push(at);
      const node = this.node(at);
      if (isLeaf(node)) return at;
      const child = childFor(node.keys, key);
      const choices = options(node.keys);
      this.add(1, `Read the page with ${keysText(node.keys)}. Where does ${key} belong?`, { [at]: "active" }, { prediction: { prompt: "Which link leads on?", options: choices, answer: child } });
      at = node.children[child]!;
      this.add(1, `Follow the link for "${choices[child]!.toLowerCase()}".`, { [at]: "new" });
    }
  }
}

const EMPTY: BTree = { root: 0, nodes: { 0: { id: 0, keys: [], children: [], next: null } } };

/** Insert one key and record every step. The way down is stored in `path`, so splits can go back up. */
function insertInto(r: Recorder, key: number) {
  const leaf = r.descend(key);
  const way = [...r.path];
  if (r.node(leaf).keys.includes(key)) {
    r.add(2, `${key} is already in this leaf. Every key is stored once, so nothing changes.`, { [leaf]: "done" });
    return;
  }
  const before = r.node(leaf);
  r.add(2, `This leaf holds ${keysText(before.keys)}. ${key} belongs here.`, { [leaf]: "active" }, {
    prediction: { prompt: "Is there room?", options: ["Yes", "No, the page must split"], answer: before.keys.length < MAX_KEYS ? 0 : 1 },
  });
  r.put({ ...before, keys: [...before.keys, key].sort((a, b) => a - b) });
  let id = way.pop()!;
  while (r.node(id).keys.length > MAX_KEYS) {
    const full = r.node(id);
    r.add(3, `The page would hold ${keysText(full.keys)}. That is one too many, so it splits.`, { [id]: "out" });
    const fresh = Math.max(...Object.keys(r.tree.nodes).map(Number)) + 1;
    const middle = full.keys[2]!;
    if (isLeaf(full)) {
      // In a leaf the middle key is copied up and also stays, because the rows hang on the leaves.
      r.put({ ...full, keys: full.keys.slice(0, 2), next: fresh });
      r.put({ id: fresh, keys: full.keys.slice(2), children: [], next: full.next });
    } else {
      r.put({ ...full, keys: full.keys.slice(0, 2), children: full.children.slice(0, 3) });
      r.put({ id: fresh, keys: full.keys.slice(3), children: full.children.slice(3), next: null });
    }
    const verb = isLeaf(full) ? "copied" : "moved";
    let parent = way.pop();
    if (parent === undefined) {
      parent = fresh + 1;
      r.put({ id: parent, keys: [middle], children: [id, fresh], next: null });
      r.tree = { ...r.tree, root: parent };
      r.add(5, `The page that split was the root, so ${middle} is ${verb} into a new root. The tree is one level higher.`, { [parent]: "new", [fresh]: "new" });
      return;
    }
    const above = r.node(parent);
    const place = above.children.indexOf(id);
    r.put({ ...above, keys: above.keys.toSpliced(place, 0, middle), children: above.children.toSpliced(place + 1, 0, fresh) });
    r.add(4, `Half of the keys go to a new page, and ${middle} is ${verb} up into the page above.`, { [parent]: "active", [fresh]: "new" });
    id = parent;
  }
  if (r.node(leaf).keys.includes(key) && way.length === r.path.length - 1) r.add(2, `There is room, so ${key} goes in. No other page changes.`, { [leaf]: "done" });
}

export function buildBTree(keys: readonly number[]): BTree {
  const r = new Recorder(EMPTY);
  for (const key of keys) {
    r.path = [];
    insertInto(r, key);
  }
  return r.tree;
}

export function insertBTree({ keys, target }: { keys: readonly number[]; target: number }): BTreeStep[] {
  const r = new Recorder(buildBTree(keys));
  r.add(0, `Insert ${target}. First find the leaf where it belongs.`);
  insertInto(r, target);
  r.add(0, "Done. Every leaf is still at the same depth.");
  return r.frames;
}

export function searchBTree({ keys, target }: { keys: readonly number[]; target: number }): BTreeStep[] {
  const r = new Recorder(buildBTree(keys));
  r.add(0, `Look for ${target}, starting at the root.`);
  const leaf = r.descend(target);
  const found = r.node(leaf).keys.includes(target);
  r.add(2, `This is a leaf. It holds ${keysText(r.node(leaf).keys)}.`, { [leaf]: "active" }, { prediction: { prompt: `Is ${target} in the index?`, options: ["Yes", "No"], answer: found ? 0 : 1 } });
  const pages = `${r.path.length} ${r.path.length === 1 ? "page was" : "pages were"} read`;
  r.add(found ? 3 : 4, found ? `Found ${target}. Its entry says where the row is stored. ${pages}.` : `${target} is not here, so it is nowhere in the index. ${pages}.`, { [leaf]: found ? "done" : "out" }, { found });
  return r.frames;
}

export function rangeBTree({ keys, from, to }: { keys: readonly number[]; from: number; to: number }): BTreeStep[] {
  const r = new Recorder(buildBTree(keys));
  r.add(0, `Find every key from ${from} to ${to}. First go down to where ${from} would be.`);
  const read: Record<number, NodeState> = {};
  for (let at = r.descend(from); ; ) {
    const { keys: here, next } = r.node(at);
    const hits = here.filter((k) => k >= from && k <= to);
    r.output.push(...hits);
    const more = next !== null && (here.at(-1) ?? 0) <= to;
    r.add(2, `This leaf holds ${keysText(here)}. ${hits.length ? `${keysText(hits)} ${hits.length === 1 ? "is" : "are"} in the range.` : "None of them is in the range."}`, { ...read, [at]: "active" }, {
      prediction: { prompt: "What happens next?", options: ["Follow the link to the next leaf", "Stop"], answer: more ? 0 : 1 },
    });
    read[at] = "done";
    if (!more) {
      r.add(4, `${next === null ? "This was the last leaf." : `${here.at(-1)} is past ${to}, so nothing further can match.`} Result: ${listText(r.output)}.`, { ...read });
      return r.frames;
    }
    at = next;
    r.path.push(at);
    r.add(3, "Follow the link to the next leaf. There is no need to go back to the root.", { ...read, [at]: "new" });
  }
}

export const leavesOf = ({ nodes, root }: BTree): PageNode[] => {
  let at = nodes[root]!;
  while (!isLeaf(at)) at = nodes[at.children[0]!]!;
  const out = [at];
  while (at.next !== null) out.push((at = nodes[at.next]!));
  return out;
};

const widthOf = (keys: readonly number[]) => Math.max(46, keys.join(" ").length * 11 + 18);

function drawTree(f: BTreeStep): Scene {
  const depth = (id: number): number => (isLeaf(f.nodes[id]!) ? 0 : 1 + depth(f.nodes[id]!.children[0]!));
  const height = depth(f.root);
  const leaves = leavesOf(f);
  const gap = 28;
  const total = leaves.reduce((n, l) => n + widthOf(l.keys) + gap, -gap);
  const width = Math.max(400, total + 40);
  const at = new Map<number, readonly [number, number]>();
  let x = (width - total) / 2;
  const y = (level: number) => 45 + (height - level) * 85;
  for (const l of leaves) {
    at.set(l.id, [x + widthOf(l.keys) / 2, y(0)]);
    x += widthOf(l.keys) + gap;
  }
  const place = (id: number): number => {
    const { children } = f.nodes[id]!;
    if (children.length > 0) {
      const xs = children.map(place);
      at.set(id, [(xs[0]! + xs.at(-1)!) / 2, y(depth(id))]);
    }
    return at.get(id)![0];
  };
  place(f.root);
  const bottom = y(0) + 45;
  return {
    width,
    height: Math.max(170, bottom + (f.output.length ? 40 : 0)),
    nodes: [...at].map(([id, [nx, ny]]) => ({ key: String(id), x: nx, y: ny, width: widthOf(f.nodes[id]!.keys), label: f.nodes[id]!.keys.join(" "), state: f.states[id] ?? "idle", shape: "box" as const })),
    edges: [...at.keys()].flatMap((id) => {
      const { children, next, keys } = f.nodes[id]!;
      const [px, py] = at.get(id)!;
      return [
        ...children.map((c, i) => ({
          key: `${id}-${c}`, from: [px + (i - (children.length - 1) / 2) * 20, py + 23] as const, to: [at.get(c)![0], at.get(c)![1] - 25] as const, state: "idle" as const, arrow: false,
        })),
        ...(next === null ? [] : [{ key: `next-${id}`, from: [px + widthOf(keys) / 2 + 1, py] as const, to: [at.get(next)![0] - widthOf(f.nodes[next]!.keys) / 2 - 2, py] as const, state: "idle" as const, arrow: true }]),
      ];
    }),
    texts: f.output.length ? [{ key: "out", x: width / 2, y: bottom + 22, text: `Found: ${f.output.join(", ")}` }] : [],
  };
}

function describeTree(f: BTreeStep): string {
  const parts = Object.values(f.nodes).filter((n) => !isLeaf(n)).map((n) => `${n.id === f.root ? "The root" : "A page"} holds ${keysText(n.keys)}.`);
  return `B+ tree. ${parts.join(" ")} Leaves, left to right: ${leavesOf(f).map((l) => keysText(l.keys)).join("; ")}.${f.output.length ? ` Found: ${listText(f.output)}.` : ""}`;
}

function readKeys(values: readonly string[]): number[] {
  const keys = readList(values, 0, MAX_TREE);
  if (keys.some((k) => k < 0)) throw new FieldError(0, `Use whole numbers from 0 to ${MAX_ABS}.`);
  const twice = keys.find((k, i) => keys.indexOf(k) !== i);
  if (twice !== undefined) throw new FieldError(0, `${twice} is there twice. Each key is stored once.`);
  return keys;
}

const KEYS = { label: "Keys", help: `Up to ${MAX_TREE} different whole numbers from 0 to ${MAX_ABS}, in the order they are added.` };
const LEVELS = "10, 20, 30, 40, 50, 60, 70, 80, 90";
const treeParts = { draw: drawTree, describe: describeTree };
const pages = (f: BTreeStep) => [["Pages read", f.path.length]] as const;

export const INDEX_SIMULATORS = {
  "table-scan": defineSimulator({
    pseudocode: ["for each page of the table:", "  read the page from disk", "  if the row is there: return it", "return not found"],
    fields: [
      { label: "Row ids", help: `In the order they are stored, up to ${MAX_ROWS}. ${ROWS_PER_PAGE} rows fit on a page.` },
      { label: "Look for id", help: `From 0 to ${MAX_ABS}.` },
    ],
    presets: [
      { label: "On a late page", values: ["42, 7, 19, 63, 88, 5, 31, 50, 12, 77, 26, 94, 3, 60, 71, 38", "60"] },
      { label: "On the first page", values: ["42, 7, 19, 63, 88, 5, 31, 50", "7"] },
      { label: "Not in the table", values: ["42, 7, 19, 63, 88, 5, 31, 50, 12, 77", "40"] },
    ],
    random: (r) => {
      const rows = distinct(r, pickInt(r, 10, 20), 0, 99);
      return [rows.join(", "), String(rows[pickInt(r, 0, rows.length - 1)])];
    },
    legend: [{ state: "active", text: "Being read" }, { state: "out", text: "Read, no match" }, { state: "done", text: "Row found" }],
    read: (v) => {
      const rows = readList(v, 0, MAX_ROWS);
      if (rows.some((x) => x < 0) || new Set(rows).size !== rows.length) throw new FieldError(0, `Use different whole numbers from 0 to ${MAX_ABS}.`);
      return { rows, target: readNumber(v, 1, 0) };
    },
    simulate: scanTable,
    draw: drawScan,
    describe: (f: ScanStep) => `${f.pages.map((p, i) => `Page ${i + 1}: ${p.join(", ")}.`).join(" ")} ${f.read} read so far.`.trim(),
    counts: (f: ScanStep) => [["Pages read", f.read], ["Pages in the table", f.pages.length]] as const,
  }),
  "btree-search": defineSimulator({
    pseudocode: ["start at the root", "while not at a leaf: follow a link", "at the leaf: look for the key", "  there: follow it to the row", "  not there: not found"],
    fields: [KEYS, { label: "Look for", help: `From 0 to ${MAX_ABS}.` }],
    presets: [
      { label: "Key is there", values: [LEVELS, "70"] },
      { label: "Key is missing", values: [LEVELS, "45"] },
      { label: "Small index", values: ["10, 20, 30, 40, 50", "20"] },
    ],
    random: (r) => {
      const keys = distinct(r, pickInt(r, 7, 11), 1, 99);
      return [keys.join(", "), String(keys[pickInt(r, 0, keys.length - 1)])];
    },
    legend: [{ state: "active", text: "Page being read" }, { state: "new", text: "Next page" }, { state: "done", text: "Found" }, { state: "out", text: "Not found here" }],
    read: (v) => ({ keys: readKeys(v), target: readNumber(v, 1, 0) }),
    simulate: searchBTree, ...treeParts, counts: pages,
  }),
  "btree-insert": defineSimulator({
    pseudocode: ["go down to the right leaf", "  follow the links", "put the key in the leaf", "more than 3 keys: split the page", "  send the middle key up", "  the root split: make a new root"],
    fields: [KEYS, { label: "Key to insert", help: `From 0 to ${MAX_ABS}.` }],
    presets: [
      { label: "There is room", values: ["10, 20, 30, 40, 50", "15"] },
      { label: "A leaf splits", values: ["10, 20, 30, 40, 50", "60"] },
      { label: "The root splits", values: [LEVELS, "95"] },
      { label: "Already there", values: ["10, 20, 30, 40, 50", "30"] },
    ],
    random: (r) => {
      const [target, ...keys] = distinct(r, pickInt(r, 6, 11), 1, 99) as [number, ...number[]];
      return [keys.join(", "), String(target)];
    },
    legend: [{ state: "active", text: "In use now" }, { state: "new", text: "Next or new page" }, { state: "out", text: "Too full" }, { state: "done", text: "Key is here" }],
    read: (v) => ({ keys: readKeys(v), target: readNumber(v, 1, 0) }),
    simulate: insertBTree, ...treeParts,
    counts: (f: BTreeStep) => [["Pages read", f.path.length], ["Pages in the index", Object.keys(f.nodes).length]] as const,
  }),
  "btree-range": defineSimulator({
    pseudocode: ["go down to the leaf for the start", "  follow the links", "collect the keys in the range", "follow the link to the next leaf", "stop once a key is past the end"],
    fields: [KEYS, { label: "From", help: `From 0 to ${MAX_ABS}.` }, { label: "To", help: "Not less than the start." }],
    presets: [
      { label: "Several leaves", values: [LEVELS, "25", "65"] },
      { label: "One leaf", values: [LEVELS, "10", "15"] },
      { label: "Nothing in the range", values: [LEVELS, "41", "49"] },
    ],
    random: (r) => {
      const [from, to] = distinct(r, 2, 1, 99).sort((a, b) => a - b) as [number, number];
      return [distinct(r, pickInt(r, 7, 11), 1, 99).join(", "), String(from), String(to)];
    },
    legend: [{ state: "active", text: "Page being read" }, { state: "new", text: "Next page" }, { state: "done", text: "Leaf dealt with" }],
    read: (v) => {
      const from = readNumber(v, 1, 0);
      return { keys: readKeys(v), from, to: readNumber(v, 2, from) };
    },
    simulate: rangeBTree, ...treeParts,
    counts: (f: BTreeStep) => [["Pages read", f.path.length], ["Keys found", f.output.length]] as const,
  }),
};
