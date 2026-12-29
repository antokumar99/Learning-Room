import type { Step } from "@/engine/simulation/types";
import { FieldError, defineSimulator, listText, pickInt, readNumber, type NodeState, type Scene } from "../../simulator";

export const MAX_NODE = 10;
const MAX_EDGES = 16;

export type Edge = readonly [number, number];
export interface Graph {
  nodes: readonly number[];
  edges: readonly Edge[];
}

export interface GraphFrame extends Step, Graph {
  states: Readonly<Record<number, NodeState>>;
  /** The edge being looked at. */
  looking: Edge | null;
  /** Edges by which nodes were first reached. */
  tree: readonly Edge[];
  /** The queue from front to back, or the chain of open calls from first to latest. */
  waiting: readonly number[];
  waitingName: string;
  order: readonly number[];
}

export const neighbours = ({ edges }: Graph, node: number) =>
  edges.flatMap(([a, b]) => (a === node ? [b] : b === node ? [a] : [])).sort((a, b) => a - b);

const sameEdge = (e: Edge, a: number, b: number) => (e[0] === a && e[1] === b) || (e[0] === b && e[1] === a);

function finish(graph: Graph, order: readonly number[], start: number) {
  const missed = graph.nodes.filter((n) => !order.includes(n));
  return missed.length === 0 ? "Every node has been visited." : `${listText(missed)} cannot be reached from ${start}.`;
}

interface Input extends Graph {
  start: number;
}

export function breadthFirst({ start, ...graph }: Input): GraphFrame[] {
  const frames: GraphFrame[] = [];
  const marked = new Set([start]);
  const queue = [start];
  const order: number[] = [];
  const tree: Edge[] = [];
  const add = (line: number, description: string, current: number | null, extra: Partial<GraphFrame> = {}) => {
    const states: Record<number, NodeState> = {};
    for (const n of marked) states[n] = "new";
    for (const n of order) states[n] = "done";
    if (current !== null) states[current] = "active";
    frames.push({ looking: null, ...extra, ...graph, line, description, states, tree: [...tree], waiting: [...queue], waitingName: "Queue, front first", order: [...order] });
  };
  add(0, `Mark ${start} and put it in the queue.`, null);
  while (queue.length > 0) {
    if (queue.length > 1) {
      add(1, "Take the next node from the queue.", null, {
        prediction: { prompt: "Which node comes next?", options: [String(queue.at(-1)), String(queue[0])], answer: 1 },
      });
    }
    const node = queue.shift()!;
    order.push(node);
    add(2, `Visit ${node}, which was at the front.`, node);
    for (const next of neighbours(graph, node)) {
      const fresh = !marked.has(next);
      if (fresh) {
        marked.add(next);
        queue.push(next);
        tree.push([node, next]);
      }
      add(4, fresh ? `${next} is new. Mark it and add it to the back of the queue.` : `${next} is already marked, so skip it.`, node, { looking: [node, next] });
    }
  }
  add(1, `The queue is empty. ${finish(graph, order, start)}`, null);
  return frames;
}

export function depthFirst({ start, ...graph }: Input): GraphFrame[] {
  const frames: GraphFrame[] = [];
  const order: number[] = [];
  const open: number[] = [];
  const tree: Edge[] = [];
  const add = (line: number, description: string, extra: Partial<GraphFrame> = {}) => {
    const states: Record<number, NodeState> = {};
    for (const n of order) states[n] = "done";
    for (const n of open) states[n] = "new";
    const current = open.at(-1);
    if (current !== undefined) states[current] = "active";
    frames.push({ looking: null, ...extra, ...graph, line, description, states, tree: [...tree], waiting: [...open], waitingName: "Open calls, latest last", order: [...order] });
  };
  add(0, `Start at ${start}.`);
  const visit = (node: number) => {
    open.push(node);
    order.push(node);
    add(1, `Visit ${node} and mark it.`);
    for (const next of neighbours(graph, node)) {
      const fresh = !order.includes(next);
      add(3, `Look at ${next}, a neighbour of ${node}.`, {
        looking: [node, next],
        prediction: { prompt: "What happens next?", options: [`Go to ${next}`, `Skip ${next}`], answer: fresh ? 0 : 1 },
      });
      if (!fresh) continue;
      tree.push([node, next]);
      visit(next);
    }
    open.pop();
    const back = open.at(-1);
    add(4, back === undefined ? `${node} has no neighbours left. ${finish(graph, order, start)}` : `${node} has no neighbours left, so go back to ${back}.`);
  };
  visit(start);
  return frames;
}

/** Edges such as `1-2`. A number on its own is a node without edges. */
export function readGraph(text: string): Graph {
  const nodes = new Set<number>();
  const edges: Edge[] = [];
  for (const part of text.trim().split(/\s*,\s*/)) {
    const match = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(part);
    const ends = match ? [match[1], match[2]].flatMap((x) => (x === undefined ? [] : [Number(x)])) : [];
    if (ends.length === 0 || ends.some((n) => n < 1 || n > MAX_NODE)) {
      throw new FieldError(0, `"${part.slice(0, 20)}" was not understood. Write edges such as 1-2, using nodes 1 to ${MAX_NODE}.`);
    }
    const [a, b] = ends as [number, number | undefined];
    ends.forEach((n) => nodes.add(n));
    if (b === undefined) continue;
    if (a === b) throw new FieldError(0, `${part} joins a node to itself. Use two different nodes.`);
    if (!edges.some((e) => sameEdge(e, a, b))) edges.push([a, b]);
  }
  if (edges.length > MAX_EDGES) throw new FieldError(0, `That is ${edges.length} edges. Use at most ${MAX_EDGES}.`);
  return { nodes: [...nodes].sort((a, b) => a - b), edges };
}

/** A connected graph: a random tree with a few extra edges. */
export function randomGraph(random: () => number, count = pickInt(random, 6, 8)): Graph {
  const edges: Edge[] = [];
  for (let n = 2; n <= count; n++) edges.push([pickInt(random, Math.max(1, n - 3), n - 1), n]);
  for (let i = 0; i < 2; i++) {
    const a = pickInt(random, 1, count);
    const b = pickInt(random, 1, count);
    if (a !== b && !edges.some((e) => sameEdge(e, a, b))) edges.push([Math.min(a, b), Math.max(a, b)]);
  }
  return { nodes: Array.from({ length: count }, (_, i) => i + 1), edges };
}
export const edgeText = (edges: readonly Edge[]) => edges.map((e) => e.join("-")).join(", ");

const WIDTH = 440;
function draw(f: GraphFrame): Scene {
  const at = new Map<number, readonly [number, number]>(
    f.nodes.map((n, i) => {
      const angle = (i / f.nodes.length) * 2 * Math.PI - Math.PI / 2;
      return [n, [WIDTH / 2 + Math.cos(angle) * 165, 165 + Math.sin(angle) * 130]];
    }),
  );
  return {
    width: WIDTH,
    height: 390,
    nodes: f.nodes.map((n) => ({ key: String(n), x: at.get(n)![0], y: at.get(n)![1], label: String(n), state: f.states[n] ?? "idle", shape: "circle" as const })),
    edges: f.edges.map((e) => ({
      key: e.join("-"),
      from: at.get(e[0])!,
      to: at.get(e[1])!,
      arrow: false,
      state: f.looking && sameEdge(e, ...f.looking) ? ("active" as const) : f.tree.some((t) => sameEdge(t, ...e)) ? ("done" as const) : ("idle" as const),
    })),
    texts: [
      { key: "waiting", x: WIDTH / 2, y: 350, text: `${f.waitingName}: ${listText(f.waiting)}` },
      { key: "order", x: WIDTH / 2, y: 376, text: `Visited in order: ${listText(f.order)}` },
    ],
  };
}

const describe = (f: GraphFrame) =>
  `Graph with nodes ${listText(f.nodes)} and edges ${listText(f.edges.map((e) => e.join(" to ")))}. ${f.waitingName}: ${listText(f.waiting)}. Visited in order: ${listText(f.order)}.`;
const counts = (f: GraphFrame) => [["Nodes visited", f.order.length], ["Nodes waiting", f.waiting.length]] as const;

function read(values: readonly string[]): Input {
  const graph = readGraph(values[0] ?? "");
  const start = readNumber(values, 1, 1, MAX_NODE);
  if (!graph.nodes.includes(start)) throw new FieldError(1, `${start} is not in the graph.`);
  return { ...graph, start };
}

const FIELDS = [
  { label: "Edges", help: `Such as 1-2, 1-3. Nodes are 1 to ${MAX_NODE}, with up to ${MAX_EDGES} edges.` },
  { label: "Start at", help: "A node in the graph." },
];
const PRESETS = [
  { label: "With a cycle", values: ["1-2, 1-3, 2-4, 3-4, 4-5, 5-6", "1"] },
  { label: "Tree", values: ["1-2, 1-3, 2-4, 2-5, 3-6, 3-7", "1"] },
  { label: "Not all connected", values: ["1-2, 2-3, 1-3, 4-5", "1"] },
];
const random = (r: () => number) => [edgeText(randomGraph(r).edges), "1"];

export const GRAPH_SIMULATORS = {
  bfs: defineSimulator({
    pseudocode: ["mark start, put it in the queue", "while the queue is not empty", "  node = take from the front, visit it", "  for each neighbour, smallest first", "    if not marked: mark it, add it to the back"],
    fields: FIELDS, presets: PRESETS, random,
    legend: [{ state: "active", text: "Current node" }, { state: "new", text: "Marked, waiting" }, { state: "done", text: "Visited" }],
    read, simulate: breadthFirst, draw, describe, counts,
  }),
  dfs: defineSimulator({
    pseudocode: ["dfs(node):", "  visit node and mark it", "  for each neighbour, smallest first", "    if not marked: dfs(neighbour)", "  go back"],
    fields: FIELDS, presets: PRESETS, random,
    legend: [{ state: "active", text: "Current node" }, { state: "new", text: "Visited, call still open" }, { state: "done", text: "Visited, finished" }],
    read, simulate: depthFirst, draw, describe, counts,
  }),
};
