import type { Step } from "@/engine/simulation/types";
import { MAX_ABS } from "../array-input";
import { FieldError, defineSimulator, distinct, listText, pickInt, readList, readNumber, type NodeState, type Scene } from "../../simulator";

export const MAX_NODES = 10;

export interface TreeNode {
  id: number;
  value: number;
  left: number | null;
  right: number | null;
}

export interface Tree {
  root: number | null;
  nodes: Readonly<Record<number, TreeNode>>;
}

export interface TreeFrame extends Step, Tree {
  states: Readonly<Record<number, NodeState>>;
  comparisons: number;
  /** Values visited so far, in order. */
  output: readonly number[];
  /** Values compared so far, in order. */
  path: readonly number[];
  /** Set on the last frame of a search or removal. */
  found?: boolean;
}

export function buildTree(values: readonly number[]): Tree {
  const nodes: Record<number, TreeNode> = {};
  values.forEach((value, id) => {
    nodes[id] = { id, value, left: null, right: null };
    if (id === 0) return;
    for (let at = nodes[0]!; ; ) {
      const side = value < at.value ? "left" : "right";
      const next = at[side];
      if (next === null) {
        at[side] = id;
        return;
      }
      at = nodes[next]!;
    }
  });
  return { root: values.length ? 0 : null, nodes };
}

export function inorderIds({ root, nodes }: Tree): number[] {
  const walk = (id: number | null): number[] => (id === null ? [] : [...walk(nodes[id]!.left), id, ...walk(nodes[id]!.right)]);
  return walk(root);
}

interface Input {
  values: readonly number[];
  target: number;
}

class Recorder {
  readonly frames: TreeFrame[] = [];
  comparisons = 0;
  path: number[] = [];
  output: number[] = [];
  constructor(public tree: Tree) {}
  node = (id: number) => this.tree.nodes[id]!;
  edit(id: number, change: Partial<TreeNode>) {
    this.tree = { ...this.tree, nodes: { ...this.tree.nodes, [id]: { ...this.node(id), ...change } } };
  }
  add(line: number, description: string, extra: Partial<Pick<TreeFrame, "states" | "prediction" | "found">> = {}) {
    this.frames.push({ states: {}, ...extra, line, description, ...this.tree, comparisons: this.comparisons, path: [...this.path], output: [...this.output] });
  }
  /** Compare the target with one node, with a prediction of where to go. */
  compare(line: number, id: number, target: number, states: TreeFrame["states"], stay: string) {
    const { value } = this.node(id);
    this.comparisons++;
    this.path.push(value);
    this.add(line, `Compare ${target} with ${value}.`, {
      states: { ...states, [id]: "active" },
      prediction: { prompt: "What happens next?", options: ["Go left", stay, "Go right"], answer: target === value ? 1 : target < value ? 0 : 2 },
    });
  }
}

export function searchTree({ values, target }: Input): TreeFrame[] {
  const r = new Recorder(buildTree(values));
  r.add(0, `Look for ${target}, starting at the root.`);
  const seen: Record<number, NodeState> = {};
  let at = r.tree.root;
  while (at !== null) {
    const { value, left, right } = r.node(at);
    r.compare(2, at, target, seen, "Return this node");
    if (value === target) {
      r.add(2, `Found ${target} after ${r.comparisons} ${r.comparisons === 1 ? "comparison" : "comparisons"}.`, { states: { ...seen, [at]: "done" }, found: true });
      return r.frames;
    }
    seen[at] = "out";
    const smaller = target < value;
    at = smaller ? left : right;
    r.add(smaller ? 3 : 4, `${target} is ${smaller ? "less" : "greater"} than ${value}, so it can only be on the ${smaller ? "left" : "right"}.`, { states: { ...seen } });
  }
  r.add(5, `There is no node there, so ${target} is not in the tree.`, { states: { ...seen }, found: false });
  return r.frames;
}

export function insertIntoTree({ values, target }: Input): TreeFrame[] {
  const r = new Recorder(buildTree(values));
  const id = values.length;
  const fresh: TreeNode = { id, value: target, left: null, right: null };
  if (r.tree.root === null) {
    r.add(0, `The tree is empty, so ${target} becomes the root.`);
    r.tree = { root: id, nodes: { [id]: fresh } };
    r.add(0, `${target} is the root.`, { states: { [id]: "new" } });
    return r.frames;
  }
  r.add(1, `Insert ${target}. Start at the root and look for its place.`);
  const seen: Record<number, NodeState> = {};
  for (let at = r.tree.root; ; ) {
    const node = r.node(at);
    r.compare(1, at, target, seen, "Stop, it is already here");
    if (node.value === target) {
      r.add(5, `${target} is already in the tree. This tree stores each value once, so nothing changes.`, { states: { ...seen, [at]: "done" } });
      return r.frames;
    }
    seen[at] = "out";
    const side = target < node.value ? "left" : "right";
    const next = node[side];
    if (next === null) {
      r.tree = { ...r.tree, nodes: { ...r.tree.nodes, [id]: fresh } };
      r.edit(at, { [side]: id });
      r.add(4, `${node.value} has no ${side} child, so ${target} goes there.`, { states: { [id]: "new" } });
      return r.frames;
    }
    r.add(side === "left" ? 2 : 3, `${target} is ${side === "left" ? "less" : "greater"} than ${node.value}, so go ${side}.`, { states: { ...seen } });
    at = next;
  }
}

export function removeFromTree({ values, target }: Input): TreeFrame[] {
  const r = new Recorder(buildTree(values));
  r.add(0, `Remove ${target}. First find it, as in a search.`);
  let parent: number | null = null;
  let at = r.tree.root;
  while (at !== null && r.node(at).value !== target) {
    const { value, left, right } = r.node(at);
    r.compare(0, at, target, {}, "This is the node");
    parent = at;
    at = target < value ? left : right;
  }
  if (at === null) {
    r.add(0, `${target} is not in the tree, so nothing changes.`, { found: false });
    return r.frames;
  }
  r.compare(0, at, target, {}, "This is the node");

  /** Put `child` where `id` was, and drop `id` from the tree. */
  const replace = (id: number, above: number | null, child: number | null) => {
    if (above === null) r.tree = { ...r.tree, root: child };
    else r.edit(above, r.node(above).left === id ? { left: child } : { right: child });
    const nodes = { ...r.tree.nodes };
    delete nodes[id];
    r.tree = { ...r.tree, nodes };
  };

  const { left, right } = r.node(at);
  const children = [left, right].filter((c) => c !== null).length;
  r.add(children + 1, `Found ${target}. It has ${["no children", "one child", "two children"][children]}.`, {
    states: { [at]: "out" },
    prediction: { prompt: "What replaces it?", options: ["Nothing", "Its only child", "The smallest value on its right"], answer: children },
  });
  if (left === null || right === null) {
    const child = left ?? right;
    replace(at, parent, child);
    r.add(children + 1, child === null ? `${target} is removed. Nothing else changes.` : `${r.node(child).value} moves up into its place, with everything below it.`, {
      states: child === null ? {} : { [child]: "done" }, found: true,
    });
    return r.frames;
  }
  let above = at;
  let next = right;
  r.add(3, `Look for the smallest value on the right. Start at ${r.node(next).value}.`, { states: { [at]: "out", [next]: "active" } });
  for (let l = r.node(next).left; l !== null; l = r.node(next).left) {
    above = next;
    next = l;
    r.add(3, `Go left to ${r.node(next).value}.`, { states: { [at]: "out", [next]: "active" } });
  }
  const { value } = r.node(next);
  r.edit(at, { value });
  r.add(4, `${value} has no left child, so it is the smallest. Copy it over ${target}.`, { states: { [at]: "done", [next]: "active" } });
  replace(next, above, r.node(next).right);
  r.add(4, `Remove the old ${value}. Everything on the left is still smaller, and everything on the right still larger.`, { states: { [at]: "done" }, found: true });
  return r.frames;
}

export function traverseInOrder({ values }: { values: readonly number[] }): TreeFrame[] {
  const r = new Recorder(buildTree(values));
  const done: Record<number, NodeState> = {};
  r.add(0, r.tree.root === null ? "The tree is empty, so there is nothing to visit." : "Visit every node: left side first, then the node, then the right side.");
  const walk = (id: number) => {
    const { value, left, right } = r.node(id);
    r.add(2, `At ${value}. ${left === null ? "It has no left child." : "Its left side comes first."}`, {
      states: { ...done, [id]: "active" },
      prediction: { prompt: "What happens next?", options: [`Visit ${value}`, `Go left from ${value}`], answer: left === null ? 0 : 1 },
    });
    if (left !== null) walk(left);
    r.output.push(value);
    done[id] = "done";
    r.add(3, `Visit ${value}.`, { states: { ...done } });
    if (right !== null) walk(right);
  };
  if (r.tree.root !== null) {
    walk(r.tree.root);
    r.add(4, "Every node has been visited. The values came out in ascending order.", { states: { ...done } });
  }
  return r.frames;
}

function draw(f: TreeFrame): Scene {
  const ids = inorderIds(f);
  const at = new Map<number, readonly [number, number]>();
  const width = Math.max(340, ids.length * 54 + 40);
  const left = (width - (ids.length - 1) * 54) / 2;
  let depth = 0;
  const place = (id: number | null, level: number) => {
    if (id === null) return;
    depth = Math.max(depth, level);
    at.set(id, [left + ids.indexOf(id) * 54, 40 + level * 62]);
    place(f.nodes[id]!.left, level + 1);
    place(f.nodes[id]!.right, level + 1);
  };
  place(f.root, 0);
  const height = Math.max(230, 90 + depth * 62 + (f.output.length ? 40 : 0));
  return {
    width,
    height,
    nodes: ids.map((id) => ({ key: String(id), x: at.get(id)![0], y: at.get(id)![1], label: String(f.nodes[id]!.value), state: f.states[id] ?? "idle", shape: "circle" as const })),
    edges: ids.flatMap((id) =>
      [f.nodes[id]!.left, f.nodes[id]!.right].flatMap((child) =>
        child === null ? [] : [{ key: `${id}-${child}`, from: at.get(id)!, to: at.get(child)!, state: "idle" as const, arrow: false }],
      ),
    ),
    texts: [
      ...(ids.length === 0 ? [{ key: "empty", x: width / 2, y: 100, text: "The tree is empty." }] : []),
      ...(f.output.length ? [{ key: "out", x: width / 2, y: height - 14, text: `Visited: ${f.output.join(", ")}` }] : []),
    ],
  };
}

function describe(f: TreeFrame): string {
  if (f.root === null) return "The tree is empty.";
  const parts = inorderIds(f).flatMap((id) => {
    const { value, left, right } = f.nodes[id]!;
    if (left === null && right === null) return [];
    return `${value} has ${[left !== null && `${f.nodes[left]!.value} on its left`, right !== null && `${f.nodes[right]!.value} on its right`].filter(Boolean).join(" and ")}`;
  });
  return `Binary search tree with root ${f.nodes[f.root]!.value}. ${parts.length ? `${parts.join("; ")}.` : ""}${f.output.length ? ` Visited: ${listText(f.output)}.` : ""}`.trim();
}

function readTree(values: readonly string[]): number[] {
  const list = readList(values, 0, MAX_NODES);
  const twice = list.find((v, i) => list.indexOf(v) !== i);
  if (twice !== undefined) throw new FieldError(0, `${twice} appears twice. This tree stores each value once.`);
  return list;
}

const TREE = { label: "Tree values", help: `Up to ${MAX_NODES} different whole numbers, in the order they are added. The first is the root.` };
const comparisons = (f: TreeFrame) => [["Comparisons", f.comparisons]] as const;
const BALANCED = "40, 20, 60, 10, 30, 50, 70";
const ACTIVE = { state: "active", text: "Being compared" } as const;
const PASSED = { state: "out", text: "Already ruled out" } as const;
const readBoth = (v: readonly string[]) => ({ values: readTree(v), target: readNumber(v, 1) });
const randomBoth = (r: () => number) => {
  const values = distinct(r, pickInt(r, 6, 9), 1, 90);
  return [values.join(", "), String(values[pickInt(r, 0, values.length - 1)])];
};

export const TREE_SIMULATORS = {
  "bst-search": defineSimulator({
    pseudocode: ["node = root", "while node is not null", "  if target == node.value: return node", "  if target < node.value: node = node.left", "  else: node = node.right", "return not found"],
    fields: [TREE, { label: "Look for", help: `From -${MAX_ABS} to ${MAX_ABS}.` }],
    presets: [
      { label: "Balanced tree", values: [BALANCED, "50"] },
      { label: "Value is missing", values: [BALANCED, "35"] },
      { label: "Added in sorted order", values: ["10, 20, 30, 40, 50, 60", "60"] },
    ],
    random: randomBoth,
    legend: [ACTIVE, PASSED, { state: "done", text: "Found" }],
    read: readBoth, simulate: searchTree, draw, describe, counts: comparisons,
  }),
  "bst-insert": defineSimulator({
    pseudocode: ["if the tree is empty: root = new node", "compare the value with the node", "  smaller: go left", "  larger: go right", "no child there: attach the new node", "equal: already stored, stop"],
    fields: [TREE, { label: "Value to insert", help: `From -${MAX_ABS} to ${MAX_ABS}.` }],
    presets: [
      { label: "New leaf", values: [BALANCED, "35"] },
      { label: "Already there", values: [BALANCED, "30"] },
      { label: "Empty tree", values: ["", "35"] },
      { label: "Added in sorted order", values: ["10, 20, 30, 40, 50", "60"] },
    ],
    random: (r) => {
      const values = distinct(r, 8, 1, 90);
      return [values.slice(1).join(", "), String(values[0])];
    },
    legend: [ACTIVE, PASSED, { state: "new", text: "New node" }, { state: "done", text: "Already there" }],
    read: readBoth, simulate: insertIntoTree, draw, describe, counts: comparisons,
  }),
  "bst-remove": defineSimulator({
    pseudocode: ["find the node", "no children: remove it", "one child: the child takes its place", "two children: find the smallest value on the right", "  copy it here, then remove the old one"],
    fields: [TREE, { label: "Value to remove", help: `From -${MAX_ABS} to ${MAX_ABS}.` }],
    presets: [
      { label: "Two children", values: [BALANCED, "40"] },
      { label: "One child", values: ["40, 20, 60, 10, 70", "60"] },
      { label: "No children", values: [BALANCED, "10"] },
      { label: "Value is missing", values: [BALANCED, "35"] },
    ],
    random: randomBoth,
    legend: [{ state: "active", text: "Being looked at" }, { state: "out", text: "To be removed" }, { state: "done", text: "Replacement" }],
    read: readBoth, simulate: removeFromTree, draw, describe, counts: comparisons,
  }),
  "bst-inorder": defineSimulator({
    pseudocode: ["inorder(node):", "  if node is null: return", "  inorder(node.left)", "  visit node", "  inorder(node.right)"],
    fields: [TREE],
    presets: [
      { label: "Balanced tree", values: [BALANCED] },
      { label: "Mixed order", values: ["30, 50, 10, 40, 20, 60"] },
      { label: "Added in sorted order", values: ["10, 20, 30, 40, 50"] },
    ],
    random: (r) => [distinct(r, pickInt(r, 5, 8), 1, 90).join(", ")],
    legend: [{ state: "active", text: "Just reached" }, { state: "done", text: "Visited" }],
    read: (v) => ({ values: readTree(v) }), simulate: traverseInOrder, draw, describe,
    counts: (f: TreeFrame) => [["Nodes visited", f.output.length]] as const,
  }),
};
