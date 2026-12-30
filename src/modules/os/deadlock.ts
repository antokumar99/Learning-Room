import type { Step } from "@/engine/simulation/types";
import { parseArray } from "../dsa/array-input";
import { FieldError, defineSimulator, pickInt, readList, type NodeState, type Scene } from "../simulator";

const MAX_COUNT = 5;

/* ---------- Finding a circle in a resource graph ---------- */

/** Every resource has one unit. Keys and values are numbers: 1 for P1 or R1. */
export interface Holdings {
  /** Resource to the process that holds it. */
  heldBy: Readonly<Record<number, number>>;
  /** Process to the resource it waits for. */
  waitsFor: Readonly<Record<number, number>>;
}

export interface GraphStep extends Step, Holdings {
  path: readonly number[];
  current: number | null;
  free: readonly number[];
  stuck: readonly number[];
  /** The processes that wait for each other in a circle, once found. */
  circle: readonly number[];
}

const processNames = (ids: readonly number[]) => (ids.length ? ids.map((id) => `P${id}`).join(", ") : "none");
export const processesOf = ({ heldBy, waitsFor }: Holdings) =>
  [...new Set([...Object.values(heldBy), ...Object.keys(waitsFor).map(Number)])].sort((a, b) => a - b);
const resourcesOf = ({ heldBy, waitsFor }: Holdings) =>
  [...new Set([...Object.keys(heldBy).map(Number), ...Object.values(waitsFor)])].sort((a, b) => a - b);

export function findDeadlock(holdings: Holdings): GraphStep[] {
  const { heldBy, waitsFor } = holdings;
  const frames: GraphStep[] = [];
  const free: number[] = [];
  const stuck: number[] = [];
  let circle: number[] = [];
  let path: number[] = [];
  const add = (line: number, description: string, current: number | null = null, prediction?: Step["prediction"]) =>
    frames.push({ ...holdings, line, description, current, path: [...path], free: [...free], stuck: [...stuck], circle: [...circle], ...(prediction ? { prediction } : {}) });

  add(0, "An arrow from a resource to a process means that the process holds it. An arrow from a process to a resource means that it is waiting for it.");
  for (const start of processesOf(holdings)) {
    if (free.includes(start) || stuck.includes(start)) continue;
    path = [start];
    add(0, `Check P${start}. Follow the arrows from there.`, start);
    for (let at = start; ; ) {
      const resource = waitsFor[at];
      const holder = resource === undefined ? undefined : heldBy[resource];
      if (holder === undefined) {
        free.push(...path);
        const why = resource === undefined ? `P${at} is not waiting for anything, so it can finish` : `R${resource} is free, so P${at} can take it and finish`;
        const others = path.slice(0, -1);
        path = [];
        add(2, `${why}.${others.length ? ` After that, ${processNames(others)} can finish too.` : ""}`);
        break;
      }
      add(1, `P${at} waits for R${resource}, which P${holder} holds.`, at, {
        prompt: `Is P${holder} already on this path?`, options: ["Yes", "No"], answer: path.includes(holder) ? 0 : 1,
      });
      if (path.includes(holder)) {
        circle = path.slice(path.indexOf(holder));
        const others = path.slice(0, path.indexOf(holder));
        stuck.push(...path);
        path = [];
        add(3, `Back at P${holder}. ${processNames(circle)} wait for each other in a circle. This is a deadlock.${others.length ? ` ${processNames(others)} waits for them and is stuck too.` : ""}`);
        break;
      }
      if (free.includes(holder) || stuck.includes(holder)) {
        const good = free.includes(holder);
        (good ? free : stuck).push(...path);
        const names = processNames(path);
        path = [];
        add(good ? 2 : 3, good ? `P${holder} can finish, so ${names} can finish later too.` : `P${holder} is stuck, so ${names} is stuck too.`);
        break;
      }
      path.push(holder);
      at = holder;
      add(1, `Go on to P${holder}.`, holder);
    }
  }
  add(0, stuck.length === 0 ? "No circle was found, so there is no deadlock." : `Deadlock. ${processNames([...stuck].sort((a, b) => a - b))} can never continue.`);
  return frames;
}

function drawGraph(f: GraphStep): Scene {
  const processes = processesOf(f);
  const resources = resourcesOf(f);
  // Taking turns around the ring keeps the usual circle of processes and resources easy to see.
  const ring = Array.from({ length: MAX_COUNT }, (_, i) => [
    ...(resources[i] === undefined ? [] : [`R${resources[i]}`]),
    ...(processes[i] === undefined ? [] : [`P${processes[i]}`]),
  ]).flat();
  const at = new Map(ring.map((name, i): [string, readonly [number, number]] => {
    const angle = (i / ring.length) * 2 * Math.PI - Math.PI / 2;
    return [name, [230 + Math.cos(angle) * 180, 185 + Math.sin(angle) * 145]];
  }));
  const arrow = (from: string, to: string, state: "idle" | "active") => {
    const [x1, y1] = at.get(from)!;
    const [x2, y2] = at.get(to)!;
    const length = Math.hypot(x2 - x1, y2 - y1);
    const [dx, dy] = [((x2 - x1) / length) * 30, ((y2 - y1) / length) * 30];
    return { key: `${from}-${to}`, from: [x1 + dx, y1 + dy] as const, to: [x2 - dx, y2 - dy] as const, state, arrow: true };
  };
  const stateOf = (id: number): NodeState =>
    f.current === id ? "active" : f.path.includes(id) ? "new" : f.stuck.includes(id) ? "out" : f.free.includes(id) ? "done" : "idle";
  return {
    width: 460,
    height: 375,
    nodes: [
      ...processes.map((id) => ({ key: `P${id}`, x: at.get(`P${id}`)![0], y: at.get(`P${id}`)![1], label: `P${id}`, state: stateOf(id), shape: "circle" as const })),
      ...resources.map((id) => ({ key: `R${id}`, x: at.get(`R${id}`)![0], y: at.get(`R${id}`)![1], label: `R${id}`, state: "idle" as const, shape: "box" as const })),
    ],
    edges: [
      ...Object.entries(f.heldBy).map(([r, p]) => arrow(`R${r}`, `P${p}`, f.circle.includes(p) && f.circle.some((c) => f.waitsFor[c] === Number(r)) ? "active" : "idle")),
      ...Object.entries(f.waitsFor).map(([p, r]) => arrow(`P${p}`, `R${r}`, f.circle.includes(Number(p)) ? "active" : "idle")),
    ],
    texts: [],
  };
}

const describeGraph = (f: GraphStep) =>
  [
    ...Object.entries(f.heldBy).map(([r, p]) => `P${p} holds R${r}.`),
    ...Object.entries(f.waitsFor).map(([p, r]) => `P${p} waits for R${r}.`),
    `Can finish: ${processNames(f.free)}. Stuck: ${processNames(f.stuck)}.`,
  ].join(" ");

/** Pairs such as `P1 R2`. */
function readPairs(values: readonly string[], field: number): [process: number, resource: number][] {
  const text = (values[field] ?? "").trim();
  if (text === "") return [];
  return text.split(/\s*,\s*/).map((part) => {
    const match = /^p([1-5])\s*r([1-5])$/i.exec(part);
    if (!match) throw new FieldError(field, `"${part.slice(0, 20)}" was not understood. Write pairs such as P1 R2, using P1 to P${MAX_COUNT} and R1 to R${MAX_COUNT}.`);
    return [Number(match[1]), Number(match[2])];
  });
}

function readHoldings(values: readonly string[]): Holdings {
  const heldBy: Record<number, number> = {};
  const waitsFor: Record<number, number> = {};
  for (const [p, r] of readPairs(values, 0)) {
    if (heldBy[r] !== undefined && heldBy[r] !== p) throw new FieldError(0, `R${r} is held twice. Each resource has one unit, so only one process can hold it.`);
    heldBy[r] = p;
  }
  for (const [p, r] of readPairs(values, 1)) {
    if (waitsFor[p] !== undefined && waitsFor[p] !== r) throw new FieldError(1, `P${p} waits twice. A waiting process is stopped, so it can only wait for one thing.`);
    if (heldBy[r] === p) throw new FieldError(1, `P${p} already holds R${r}.`);
    waitsFor[p] = r;
  }
  if (processesOf({ heldBy, waitsFor }).length === 0) throw new FieldError(0, "Enter at least one pair.");
  return { heldBy, waitsFor };
}

/** Everyone holds their own resource and most wait for someone else's. */
export function randomHoldings(r: () => number, count = pickInt(r, 3, 5)): Holdings {
  const ids = Array.from({ length: count }, (_, i) => i + 1);
  return {
    heldBy: Object.fromEntries(ids.map((i) => [i, i])),
    waitsFor: Object.fromEntries(ids.flatMap((i) => (r() < 0.75 ? [[i, ((i - 1 + pickInt(r, 1, count - 1)) % count) + 1]] : []))),
  };
}
const pairText = (pairs: readonly (readonly [number | string, number | string])[]) => pairs.map(([p, r]) => `P${p} R${r}`).join(", ");

/* ---------- The banker's algorithm ---------- */

export interface Bank {
  free: readonly number[];
  held: readonly (readonly number[])[];
  most: readonly (readonly number[])[];
}

export interface BankStep extends Step {
  free: readonly number[];
  held: readonly (readonly number[])[];
  need: readonly (readonly number[])[];
  checking: number | null;
  /** Indices of processes that can finish, in order. */
  order: readonly number[];
  released: boolean;
  safe: boolean | null;
}

const vector = (v: readonly number[]) => `(${v.join(", ")})`;

export function checkSafety({ free: start, held, most }: Bank): BankStep[] {
  const need = most.map((m, i) => m.map((x, j) => x - held[i]![j]!));
  const frames: BankStep[] = [];
  let free = [...start];
  const order: number[] = [];
  const add = (line: number, description: string, extra: Partial<BankStep> = {}) =>
    frames.push({ checking: null, released: false, safe: null, ...extra, held, need, line, description, free: [...free], order: [...order] });

  add(0, `${vector(free)} is free. Look for an order in which every process can finish, even if each asks for all it may still need.`);
  for (let found = true; found && order.length < held.length; ) {
    found = false;
    for (let i = 0; i < held.length; i++) {
      if (order.includes(i)) continue;
      const fits = need[i]!.every((x, j) => x <= free[j]!);
      add(1, `P${i + 1} may still need ${vector(need[i]!)}. ${vector(free)} is free.`, {
        checking: i, prediction: { prompt: `Can P${i + 1} be sure to finish now?`, options: ["Yes", "No"], answer: fits ? 0 : 1 },
      });
      if (!fits) {
        add(1, `That is more than is free, so skip P${i + 1} for now.`, { checking: i });
        continue;
      }
      found = true;
      free = free.map((x, j) => x + held[i]![j]!);
      order.push(i);
      add(2, `P${i + 1} can finish. It then gives back ${vector(held[i]!)}, so ${vector(free)} is free.`, { released: true });
    }
  }
  const names = processNames(order.map((i) => i + 1));
  const left = processNames(held.map((_, i) => i + 1).filter((id) => !order.includes(id - 1)));
  if (order.length === held.length) add(3, `The state is safe. One order that works: ${names}.`, { safe: true });
  else add(4, `The state is unsafe. ${left} cannot be sure to finish, so a deadlock is possible.`, { safe: false });
  return frames;
}

function drawBank(f: BankStep): Scene {
  const types = f.free.length;
  const left = 70;
  const second = left + types * 50 + 36;
  const cell = (key: string, x: number, y: number, value: number, state: NodeState) => ({ key, x, y, label: String(value), state, shape: "box" as const });
  const y = (i: number) => 165 + i * 50;
  const stateOf = (i: number): NodeState => (f.checking === i ? "active" : f.order.includes(i) ? "done" : "idle");
  const width = Math.max(360, second + types * 50 + 10);
  return {
    width,
    height: y(f.held.length - 1) + 50,
    edges: [],
    nodes: [
      ...f.free.map((v, j) => cell(`free-${j}`, left + 25 + j * 50, 45, v, f.released ? "new" : "idle")),
      ...f.held.flatMap((row, i) => row.map((v, j) => cell(`held-${i}-${j}`, left + 25 + j * 50, y(i), v, stateOf(i)))),
      ...f.need.flatMap((row, i) => row.map((v, j) => cell(`need-${i}-${j}`, second + 25 + j * 50, y(i), v, stateOf(i)))),
    ],
    texts: [
      { key: "free", x: 36, y: 50, text: "Free" },
      { key: "held", x: left + types * 25, y: 125, text: "Holds" },
      { key: "need", x: second + types * 25, y: 125, text: types === 1 ? "Needs" : "May need" },
      ...f.held.map((_, i) => ({ key: `name-${i}`, x: 36, y: y(i) + 5, text: `P${i + 1}` })),
    ],
  };
}

const describeBank = (f: BankStep) =>
  `Free: ${vector(f.free)}. ${f.held.map((h, i) => `P${i + 1} holds ${vector(h)} and may need ${vector(f.need[i]!)} more.`).join(" ")} Can finish so far: ${processNames(f.order.map((i) => i + 1))}.`;

function readRows(values: readonly string[], field: number, columns: number): number[][] {
  const rows = (values[field] ?? "").trim().replace(/;$/, "").split(";").map((row) => {
    const parsed = parseArray(row, 3);
    if (!parsed.ok) throw new FieldError(field, parsed.error);
    return parsed.values;
  });
  if (rows.length > MAX_COUNT) throw new FieldError(field, `Use at most ${MAX_COUNT} processes.`);
  if (rows.some((row) => row.length !== columns)) throw new FieldError(field, `Each process needs ${columns} ${columns === 1 ? "number" : "numbers"}, one for each kind of resource. Put ; between processes.`);
  if (rows.flat().some((x) => x < 0)) throw new FieldError(field, "Numbers cannot be negative.");
  return rows;
}

function readBank(values: readonly string[]): Bank {
  const free = readList(values, 0, 3);
  if (free.length === 0 || free.some((x) => x < 0)) throw new FieldError(0, "Enter one to three numbers, none of them negative.");
  const held = readRows(values, 1, free.length);
  const most = readRows(values, 2, free.length);
  if (most.length !== held.length) throw new FieldError(2, `There are ${held.length} processes above but ${most.length} here.`);
  const over = most.findIndex((m, i) => m.some((x, j) => x < held[i]![j]!));
  if (over !== -1) throw new FieldError(2, `P${over + 1} already holds more than this. The most it may need has to cover what it holds.`);
  return { free, held, most };
}

export function randomBank(r: () => number, types: number, count: number): Bank {
  const row = (max: number) => Array.from({ length: types }, () => pickInt(r, 0, max));
  const held = Array.from({ length: count }, () => row(3));
  return { free: row(4), held, most: held.map((h) => h.map((x) => x + pickInt(r, 0, 5))) };
}
const rowsText = (rows: readonly (readonly number[])[]) => rows.map((x) => x.join(" ")).join("; ");

/** The example most textbooks use, with processes numbered from 1. */
export const CLASSIC_BANK: Bank = {
  free: [3, 3, 2],
  held: [[0, 1, 0], [2, 0, 0], [3, 0, 2], [2, 1, 1], [0, 0, 2]],
  most: [[7, 5, 3], [3, 2, 2], [9, 0, 2], [2, 2, 2], [4, 3, 3]],
};
const HELD = rowsText(CLASSIC_BANK.held);
const MOST = rowsText(CLASSIC_BANK.most);

export const DEADLOCK_SIMULATORS = {
  "deadlock-detection": defineSimulator({
    pseudocode: ["for each process not yet checked:", "  follow: waits for, held by", "  it can finish: so can this path", "  back on the path: deadlock"],
    fields: [
      { label: "Holds", help: "Pairs such as P1 R1, P2 R2. P1 to P5 and R1 to R5. Each resource has one unit." },
      { label: "Waits for", help: "Pairs such as P1 R2." },
    ],
    presets: [
      { label: "Two in a circle", values: ["P1 R1, P2 R2", "P1 R2, P2 R1"] },
      { label: "A chain without a circle", values: ["P1 R1, P2 R2, P3 R3", "P1 R2, P2 R3"] },
      { label: "Three, and one more waiting", values: ["P1 R1, P2 R2, P3 R3", "P1 R2, P2 R3, P3 R1, P4 R1"] },
    ],
    random: (r) => {
      const h = randomHoldings(r);
      return [pairText(Object.entries(h.heldBy).map(([res, p]) => [p, res])), pairText(Object.entries(h.waitsFor))];
    },
    legend: [
      { state: "active", text: "Being checked" },
      { state: "new", text: "On the current path" },
      { state: "done", text: "Can finish" },
      { state: "out", text: "Stuck" },
    ],
    read: readHoldings,
    simulate: findDeadlock,
    draw: drawGraph,
    describe: describeGraph,
    counts: (f: GraphStep) => [["Can finish", f.free.length], ["Stuck", f.stuck.length]] as const,
  }),
  bankers: defineSimulator({
    pseudocode: ["free = what nobody holds", "find a process whose need ≤ free", "  it finishes: free = free + held", "all finished: safe", "none fits: unsafe"],
    fields: [
      { label: "Free now", help: "One to three numbers, one for each kind of resource." },
      { label: "Held", help: "One row for each process, with ; between them." },
      { label: "Most it may need", help: "In total, including what it holds." },
    ],
    presets: [
      { label: "The textbook example", values: ["3, 3, 2", HELD, MOST] },
      { label: "Less free, unsafe", values: ["1, 0, 0", HELD, MOST] },
      { label: "One kind of resource", values: ["3", "5; 2; 2", "10; 4; 9"] },
    ],
    random: (r) => {
      const b = randomBank(r, pickInt(r, 2, 3), pickInt(r, 3, 4));
      return [b.free.join(", "), rowsText(b.held), rowsText(b.most)];
    },
    legend: [
      { state: "active", text: "Being checked" },
      { state: "done", text: "Can finish" },
      { state: "new", text: "Just given back" },
    ],
    read: readBank,
    simulate: checkSafety,
    draw: drawBank,
    describe: describeBank,
    counts: (f: BankStep) => [["Can finish", f.order.length], ["Processes", f.held.length]] as const,
  }),
};
