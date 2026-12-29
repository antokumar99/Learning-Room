import type { Step } from "@/engine/simulation/types";
import { FieldError, defineSimulator, listText, pickInt, readList, readNumber, type NodeState, type Scene, type SceneNode } from "../simulator";

const MAX_REFERENCES = 16;
const MAX_FRAMES = 5;
const MAX_PAGE = 9;

export const PAGER_IDS = ["fifo", "lru", "optimal"] as const;
export type PagerId = (typeof PAGER_IDS)[number];

type Memory = readonly (number | null)[];

export interface PagingFrame extends Step {
  references: readonly number[];
  /** Memory after each reference dealt with so far. */
  history: readonly { memory: Memory; fault: boolean; slot: number }[];
  /** The reference being dealt with, or null at the start and end. */
  at: number | null;
  /** Memory as it stands in this step. */
  memory: Memory;
  /** A frame to point out, and why. */
  marked: { slot: number; state: NodeState } | null;
  faults: number;
  hits: number;
}

interface Input {
  references: readonly number[];
  frames: number;
}

const times = (n: number) => `${n} ${n === 1 ? "page fault" : "page faults"}`;

export function replacePages(algorithm: PagerId, { references, frames }: Input): PagingFrame[] {
  const out: PagingFrame[] = [];
  const memory: (number | null)[] = Array(frames).fill(null);
  const loadedAt: number[] = Array(frames).fill(-1);
  const usedAt: number[] = Array(frames).fill(-1);
  const history: PagingFrame["history"][number][] = [];
  let faults = 0;
  let hits = 0;
  const add = (line: number, description: string, extra: Partial<PagingFrame> = {}) =>
    out.push({ at: null, marked: null, ...extra, references, line, description, history: [...history], memory: [...memory], faults, hits });

  add(0, `Memory has ${frames} ${frames === 1 ? "frame" : "frames"}, all empty. The program will use ${references.length} pages in turn.`);
  references.forEach((page, at) => {
    let slot = memory.indexOf(page);
    add(1, `Page ${page} is needed.`, { at, prediction: { prompt: `Is page ${page} in memory?`, options: ["Yes, a hit", "No, a page fault"], answer: slot === -1 ? 1 : 0 } });
    if (slot !== -1) {
      hits++;
      usedAt[slot] = at;
      history.push({ memory: [...memory], fault: false, slot });
      return add(1, `Page ${page} is already in memory. That is a hit.${algorithm === "lru" ? " It is now the most recently used page." : ""}`, { at, marked: { slot, state: "done" } });
    }
    faults++;
    slot = memory.indexOf(null);
    if (slot === -1) {
      const nextUse = memory.map((p) => {
        const i = references.indexOf(p!, at + 1);
        return i === -1 ? Infinity : i;
      });
      // The page to give up has the highest score. Equal scores only happen for pages never used again.
      const score = { fifo: loadedAt.map((t) => -t), lru: usedAt.map((t) => -t), optimal: nextUse }[algorithm];
      const highest = Math.max(...score);
      const tied = score.map((_, i) => i).filter((i) => score[i] === highest);
      slot = tied.reduce((a, b) => (loadedAt[b]! < loadedAt[a]! ? b : a));
      const victim = memory[slot]!;
      const pages = memory.map((p) => p!).sort((a, b) => a - b);
      add(3, `Page ${page} is not in memory, and every frame is taken. One page has to go.`, {
        at,
        ...(tied.length === 1 && pages.length > 1 ? { prediction: { prompt: "Which page is replaced?", options: pages.map((p) => `Page ${p}`), answer: pages.indexOf(victim) } } : {}),
      });
      const why = {
        fifo: `Page ${victim} has been in memory longest`,
        lru: `Page ${victim} has gone unused for longest`,
        optimal: nextUse[slot] === Infinity ? `Page ${victim} is never used again` : `Page ${victim} is needed again latest`,
      }[algorithm];
      add(3, `${why}, so it is replaced.${tied.length > 1 ? " Another page is never used again either. The one loaded first goes." : ""}`, { at, marked: { slot, state: "out" } });
    }
    const free = memory[slot] === null;
    memory[slot] = page;
    loadedAt[slot] = at;
    usedAt[slot] = at;
    history.push({ memory: [...memory], fault: true, slot });
    add(free ? 2 : 4, `${free ? `Page ${page} is not in memory. That is a page fault. A frame is free, so` : "Now"} load page ${page} into frame ${slot + 1}.`, { at, marked: { slot, state: "new" } });
  });
  add(0, `Done: ${times(faults)} and ${hits} ${hits === 1 ? "hit" : "hits"}.`);
  return out;
}

const COLUMN = 50;
const LEFT = 78;

function draw(f: PagingFrame): Scene {
  const rows = f.memory.length;
  const width = Math.max(380, LEFT + f.references.length * COLUMN + 10);
  const x = (i: number) => LEFT + COLUMN / 2 + i * COLUMN;
  const y = (row: number) => 125 + row * 50;
  // The current column shows memory as it is now. Until it is dealt with, it is not in the history.
  const columns: { memory: Memory; fault?: boolean; slot?: number; current: boolean }[] = f.history.map((h, i) => ({ ...h, current: i === f.at }));
  if (f.at !== null && f.history.length === f.at) columns.push({ memory: f.memory, current: true });
  const cells = columns.flatMap((c, i) =>
    c.memory.map((page, row): SceneNode => ({
      key: `${i}-${row}`,
      x: x(i),
      y: y(row),
      label: page === null ? "" : String(page),
      state: c.current && f.marked?.slot === row ? f.marked.state : c.fault && c.slot === row ? "new" : page === null ? "out" : "idle",
      shape: "box",
    })),
  );
  return {
    width,
    height: y(rows - 1) + 65,
    edges: [],
    nodes: [
      ...f.references.map((page, i): SceneNode => ({ key: `use-${i}`, x: x(i), y: 45, label: String(page), state: i === f.at ? "active" : "idle", shape: "circle" })),
      ...cells,
    ],
    texts: [
      { key: "uses", x: 36, y: 50, text: "Page" },
      ...f.memory.map((_, row) => ({ key: `row-${row}`, x: 38, y: y(row) + 5, text: `Frame ${row + 1}` })),
      ...f.history.map((h, i) => ({ key: `result-${i}`, x: x(i), y: y(rows - 1) + 46, text: h.fault ? "fault" : "hit" })),
    ],
  };
}

const describe = (f: PagingFrame) =>
  `Pages needed: ${listText(f.references)}.${f.at === null ? "" : ` Now at number ${f.at + 1}, page ${f.references[f.at]}.`} Memory: ${f.memory.map((p, i) => `frame ${i + 1} ${p === null ? "empty" : `holds page ${p}`}`).join(", ")}. Page faults: ${f.faults}. Hits: ${f.hits}.`;

function read(values: readonly string[]): Input {
  const references = readList(values, 0, MAX_REFERENCES);
  if (references.length === 0) throw new FieldError(0, "Enter at least one page.");
  if (references.some((p) => p < 0 || p > MAX_PAGE)) throw new FieldError(0, `Pages go from 0 to ${MAX_PAGE}.`);
  return { references, frames: readNumber(values, 1, 1, MAX_FRAMES) };
}

/** Pages a program might use: it often comes back to a page it used a moment ago. */
export function randomReferences(r: () => number, length: number, pages = 5): number[] {
  const list: number[] = [];
  while (list.length < length) {
    const page = list.length > 2 && r() < 0.35 ? list[list.length - pickInt(r, 2, Math.min(4, list.length))]! : pickInt(r, 1, pages);
    if (page !== list.at(-1)) list.push(page);
  }
  return list;
}

/** The reference string from Belady's anomaly: with FIFO, 4 frames do worse than 3. */
export const BELADY = [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5];

const simulator = (id: PagerId, choose: string) =>
  defineSimulator({
    pseudocode: ["for each page the program needs:", "  if it is in memory: hit", "  else if a frame is free: load it", `  else replace the one ${choose}`, "    and load the new page there"],
    fields: [
      { label: "Pages needed", help: `In order, up to ${MAX_REFERENCES} pages from 0 to ${MAX_PAGE}.` },
      { label: "Frames", help: `Places in memory, from 1 to ${MAX_FRAMES}.` },
    ],
    presets: [
      { label: "A typical program", values: ["1, 2, 3, 1, 4, 1, 5, 2, 1, 3", "3"] },
      { label: "Belady, 3 frames", values: [BELADY.join(", "), "3"] },
      { label: "Belady, 4 frames", values: [BELADY.join(", "), "4"] },
    ],
    random: (r) => [randomReferences(r, 10).join(", "), String(pickInt(r, 3, 4))],
    legend: [
      { state: "active", text: "Page needed now" },
      { state: "new", text: "Just loaded" },
      { state: "done", text: "Hit" },
      { state: "out", text: "Empty, or to be replaced" },
    ],
    read,
    simulate: (input: Input) => replacePages(id, input),
    draw,
    describe,
    counts: (f: PagingFrame) => [["Page faults", f.faults], ["Hits", f.hits]] as const,
  });

export const PAGING_SIMULATORS = {
  fifo: simulator("fifo", "loaded first"),
  lru: simulator("lru", "used longest ago"),
  optimal: simulator("optimal", "needed again latest"),
};
