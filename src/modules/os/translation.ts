import type { Step } from "@/engine/simulation/types";
import { FieldError, defineSimulator, distinct, listText, pickInt, readList, readNumber, type NodeState, type Scene, type SceneNode } from "../simulator";

const read = (n: number) => `${n} memory ${n === 1 ? "read" : "reads"}`;
const box = (key: string, x: number, y: number, label: string, state: NodeState, width: number, tag?: string): SceneNode => ({
  key, x, y, label, state, width, shape: "box", ...(tag ? { tags: [tag] } : {}),
});

/* ---------- One page table ---------- */

const MAX_PAGES = 8;
export const PAGE_SIZES = [16, 64, 256, 1024, 4096] as const;

export interface LookupStep extends Step {
  address: number;
  size: number;
  /** Frame of each page, or null when the page is not in memory. */
  table: readonly (number | null)[];
  page: number | null;
  offset: number | null;
  frame: number | null;
  /** Null until worked out. Stays null after a page fault. */
  physical: number | null;
  /** Which part this step is about. */
  focus: "page" | "table" | "frame" | "physical" | null;
  outcome: "found" | "fault" | "outside" | null;
  reads: number;
}

export function translate({ address, size, table }: { address: number; size: number; table: readonly (number | null)[] }): LookupStep[] {
  const frames: LookupStep[] = [];
  let state: Omit<LookupStep, "line" | "description" | "prediction"> = {
    address, size, table, page: null, offset: null, frame: null, physical: null, focus: null, outcome: null, reads: 0,
  };
  const add = (line: number, description: string, change: Partial<typeof state> = {}, prediction?: Step["prediction"]) => {
    state = { ...state, ...change };
    frames.push({ ...state, line, description, ...(prediction ? { prediction } : {}) });
  };
  const page = Math.floor(address / size);
  const offset = address % size;
  add(0, `The program uses address ${address}. Pages are ${size} bytes long.`);
  add(0, `${address} ÷ ${size} is ${page}, remainder ${offset}. So it is byte ${offset} of page ${page}.`, { page, offset, focus: "page" });
  if (page >= table.length) {
    add(1, `The program has only ${table.length} ${table.length === 1 ? "page" : "pages"}, 0 to ${table.length - 1}. The address is not valid, and the program is stopped.`, { outcome: "outside", focus: null });
    return frames;
  }
  const frame = table[page]!;
  add(2, `Look up page ${page} in the page table.`, { focus: "table", reads: 1 }, { prompt: "What does the table say?", options: ["The page is in a frame", "The page is not in memory"], answer: frame === null ? 1 : 0 });
  if (frame === null) {
    add(3, `Page ${page} is not in memory. That is a page fault: the system loads the page, then the program tries again.`, { outcome: "fault" });
    return frames;
  }
  add(4, `Page ${page} is in frame ${frame}. The offset stays ${offset}.`, { frame, focus: "frame" });
  add(4, `${frame} × ${size} + ${offset} = ${frame * size + offset}. That is the physical address.`, { physical: frame * size + offset, focus: "physical", outcome: "found", reads: 2 });
  return frames;
}

function drawLookup(f: LookupStep): Scene {
  const row = (i: number) => 60 + i * 50;
  const known = (value: number | null, focus: boolean): NodeState => (value === null ? "out" : focus ? "active" : "idle");
  const text = (v: number | null) => (v === null ? "" : String(v));
  const hit = f.focus !== null && f.focus !== "page" && f.page !== null && f.page < f.table.length;
  return {
    width: 440,
    height: Math.max(400, row(f.table.length - 1) + 40),
    nodes: [
      box("virtual", 295, 60, String(f.address), f.focus === null && f.outcome === null ? "active" : "idle", 110, "virtual address"),
      box("page", 240, 155, text(f.page), known(f.page, f.focus === "page"), 80, "page"),
      box("offset", 350, 155, text(f.offset), known(f.offset, f.focus === "page"), 80, "offset"),
      box("frame", 240, 250, text(f.frame), known(f.frame, f.focus === "frame"), 80, "frame"),
      box("same", 350, 250, f.frame === null ? "" : text(f.offset), known(f.frame, f.focus === "frame"), 80, "offset"),
      box("physical", 295, 345, text(f.physical), f.physical === null ? "out" : "done", 110, "physical address"),
      ...f.table.map((frame, i) => box(`entry-${i}`, 85, row(i), frame === null ? "–" : String(frame), hit && i === f.page ? (f.outcome === "fault" ? "out" : "active") : "idle", 70, i === 0 ? "page table" : undefined)),
    ],
    edges: hit
      ? [
          { key: "to-table", from: [198, 155], to: [124, row(f.page!)], state: "active", arrow: true },
          ...(f.frame === null ? [] : [{ key: "to-frame", from: [124, row(f.page!) + 10] as const, to: [196, 250] as const, state: "active" as const, arrow: true }]),
        ]
      : [],
    texts: f.table.map((_, i) => ({ key: `row-${i}`, x: 32, y: row(i) + 5, text: String(i) })),
  };
}

const describeLookup = (f: LookupStep) =>
  `Virtual address ${f.address}, page size ${f.size}. Page table: ${f.table.map((x, i) => `page ${i} ${x === null ? "not in memory" : `in frame ${x}`}`).join(", ")}.${f.page === null ? "" : ` Page ${f.page}, offset ${f.offset}.`}${f.physical === null ? "" : ` Physical address ${f.physical}.`}`;

function readTable(values: readonly string[], field: number): (number | null)[] {
  const parts = (values[field] ?? "").trim().split(/\s*,\s*/);
  if (parts.length > MAX_PAGES) throw new FieldError(field, `Use at most ${MAX_PAGES} pages.`);
  const table = parts.map((part) => {
    if (part === "-") return null;
    if (!/^\d{1,2}$/.test(part)) throw new FieldError(field, `"${part.slice(0, 20)}" was not understood. Write a frame number from 0 to 99, or - for a page that is not in memory.`);
    return Number(part);
  });
  const used = table.filter((x) => x !== null);
  const twice = used.find((x, i) => used.indexOf(x) !== i);
  if (twice !== undefined) throw new FieldError(field, `Frame ${twice} is used twice. A frame holds one page.`);
  return table;
}

function readSize(values: readonly string[], field: number): number {
  const size = PAGE_SIZES.find((s) => String(s) === (values[field] ?? "").trim());
  if (!size) throw new FieldError(field, `Use one of these page sizes: ${PAGE_SIZES.join(", ")}.`);
  return size;
}

/* ---------- A cache for the page table ---------- */

/** Rounded figures, in nanoseconds. Only the difference between them matters. */
export const TLB_TIME = 1;
export const MEMORY_TIME = 100;

export interface CacheStep extends Step {
  pages: readonly number[];
  at: number | null;
  results: readonly boolean[];
  /** Pages in the cache, by slot. */
  cache: readonly (number | null)[];
  marked: { slot: number; state: NodeState } | null;
  time: number;
}

export function runCache({ pages, entries }: { pages: readonly number[]; entries: number }): CacheStep[] {
  const frames: CacheStep[] = [];
  const cache: (number | null)[] = Array(entries).fill(null);
  const usedAt: number[] = Array(entries).fill(-1);
  const results: boolean[] = [];
  let time = 0;
  const add = (line: number, description: string, extra: Partial<CacheStep> = {}) =>
    frames.push({ at: null, marked: null, ...extra, pages, line, description, results: [...results], cache: [...cache], time });
  add(0, `The TLB is empty and has room for ${entries} ${entries === 1 ? "page" : "pages"}. Looking in it takes ${TLB_TIME} ns, and reading memory takes ${MEMORY_TIME} ns.`);
  pages.forEach((page, at) => {
    let slot = cache.indexOf(page);
    add(0, `An address on page ${page} is needed. Look in the TLB first.`, { at, prediction: { prompt: `Is page ${page} in the TLB?`, options: ["Yes, a hit", "No, a miss"], answer: slot === -1 ? 1 : 0 } });
    if (slot !== -1) {
      time += TLB_TIME + MEMORY_TIME;
      results.push(true);
      usedAt[slot] = at;
      return add(1, `Hit. The frame is known at once, so memory is read only for the data: ${TLB_TIME} + ${MEMORY_TIME} = ${TLB_TIME + MEMORY_TIME} ns.`, { at, marked: { slot, state: "done" } });
    }
    time += TLB_TIME + 2 * MEMORY_TIME;
    results.push(false);
    slot = cache.indexOf(null);
    const full = slot === -1;
    if (full) slot = usedAt.indexOf(Math.min(...usedAt));
    const old = cache[slot];
    cache[slot] = page;
    usedAt[slot] = at;
    add(2, `Miss. Read the page table in memory, then the data: ${TLB_TIME} + ${MEMORY_TIME} + ${MEMORY_TIME} = ${TLB_TIME + 2 * MEMORY_TIME} ns. Page ${page} goes into the TLB${full ? ` in place of page ${old}, which was used longest ago` : ""}.`, { at, marked: { slot, state: "new" } });
  });
  const hits = results.filter(Boolean).length;
  add(0, `Done: ${hits} of ${pages.length} were hits. On average, an access took ${Number((time / pages.length).toFixed(1))} ns.`);
  return frames;
}

function drawCache(f: CacheStep): Scene {
  const width = Math.max(380, 40 + f.pages.length * 50);
  const left = (width - f.pages.length * 50) / 2 + 25;
  const slots = (width - f.cache.length * 60) / 2 + 30;
  return {
    width,
    height: 260,
    edges: [],
    nodes: [
      ...f.pages.map((p, i): SceneNode => ({ key: `use-${i}`, x: left + i * 50, y: 50, label: String(p), state: i === f.at ? "active" : "idle", shape: "circle" })),
      ...f.cache.map((p, i): SceneNode => ({ key: `slot-${i}`, x: slots + i * 60, y: 200, label: p === null ? "" : String(p), state: f.marked?.slot === i ? f.marked.state : p === null ? "out" : "idle", shape: "box" })),
    ],
    texts: [
      ...f.results.map((hit, i) => ({ key: `result-${i}`, x: left + i * 50, y: 96, text: hit ? "hit" : "miss" })),
      { key: "tlb", x: width / 2, y: 160, text: "Pages in the TLB" },
    ],
  };
}

const describeCache = (f: CacheStep) =>
  `Pages needed: ${listText(f.pages)}.${f.at === null ? "" : ` Now at number ${f.at + 1}, page ${f.pages[f.at]}.`} In the TLB: ${listText(f.cache.filter((p) => p !== null))}. Results so far: ${listText(f.results.map((h) => (h ? "hit" : "miss")))}.`;

/* ---------- A page table in two levels ---------- */

/** An 8-bit address: 2 bits for the outer table, 2 for the inner table, 4 for the place in the page. */
export const TWO_LEVEL_PAGE = 16;
const GROUP = 4;
const bits = (n: number, length: number) => n.toString(2).padStart(length, "0");

export interface TwoLevelStep extends Step {
  address: number;
  /** Page to frame. A page that is missing is not in memory. */
  pages: Readonly<Record<number, number>>;
  split: boolean;
  /** How far the lookup has come. */
  level: 0 | 1 | 2 | 3;
  physical: number | null;
  outcome: "found" | "fault" | null;
  reads: number;
}

export const partsOf = (address: number) => ({
  outer: Math.floor(address / (GROUP * TWO_LEVEL_PAGE)),
  inner: Math.floor(address / TWO_LEVEL_PAGE) % GROUP,
  offset: address % TWO_LEVEL_PAGE,
  page: Math.floor(address / TWO_LEVEL_PAGE),
});
const hasTable = (pages: TwoLevelStep["pages"], outer: number) => Object.keys(pages).some((p) => Math.floor(Number(p) / GROUP) === outer);

export function translateTwoLevel({ address, pages }: { address: number; pages: Readonly<Record<number, number>> }): TwoLevelStep[] {
  const frames: TwoLevelStep[] = [];
  let state: Omit<TwoLevelStep, "line" | "description" | "prediction"> = { address, pages, split: false, level: 0, physical: null, outcome: null, reads: 0 };
  const add = (line: number, description: string, change: Partial<typeof state> = {}, prediction?: Step["prediction"]) => {
    state = { ...state, ...change };
    frames.push({ ...state, line, description, ...(prediction ? { prediction } : {}) });
  };
  const { outer, inner, offset, page } = partsOf(address);
  const exists = hasTable(pages, outer);
  add(0, `The program uses address ${address}, which is ${bits(address, 8)} in binary.`);
  add(0, `Split the bits: ${bits(outer, 2)} is ${outer} for the outer table, ${bits(inner, 2)} is ${inner} for the inner table, and ${bits(offset, 4)} is ${offset}, the offset.`, { split: true });
  add(1, `Read entry ${outer} of the outer table.`, { level: 1, reads: 1 }, { prompt: "What does the entry say?", options: ["Where the inner table is", "There is no inner table"], answer: exists ? 0 : 1 });
  if (!exists) {
    add(2, `There is no inner table, because none of pages ${outer * GROUP} to ${outer * GROUP + GROUP - 1} is in memory. That is a page fault.`, { outcome: "fault" });
    return frames;
  }
  const frame = pages[page];
  add(3, `Entry ${outer} leads to an inner table. Read its entry ${inner}.`, { level: 2, reads: 2 }, { prompt: "What does the entry say?", options: ["The page is in a frame", "The page is not in memory"], answer: frame === undefined ? 1 : 0 });
  if (frame === undefined) {
    add(4, `Page ${page} is not in memory. That is a page fault.`, { outcome: "fault" });
    return frames;
  }
  add(5, `The page is in frame ${frame}. ${frame} × ${TWO_LEVEL_PAGE} + ${offset} = ${frame * TWO_LEVEL_PAGE + offset}. With the data itself, that makes ${read(3)}.`, {
    level: 3, reads: 3, physical: frame * TWO_LEVEL_PAGE + offset, outcome: "found",
  });
  return frames;
}

function drawTwoLevel(f: TwoLevelStep): Scene {
  const { outer, inner, offset } = partsOf(f.address);
  const row = (i: number) => 185 + i * 50;
  const part = (key: string, x: number, width: number, value: string, tag: string, active: boolean) => box(key, x, 50, f.split ? value : "", !f.split ? "out" : active ? "active" : "idle", width, tag);
  const lost = f.outcome === "fault";
  return {
    width: 440,
    height: 440,
    nodes: [
      part("outer", 90, 90, bits(outer, 2), "outer", f.level === 1),
      part("inner", 210, 90, bits(inner, 2), "inner", f.level === 2),
      part("offset", 345, 110, bits(offset, 4), "offset", f.level === 3),
      ...Array.from({ length: GROUP }, (_, i) => box(`outer-${i}`, 90, row(i), hasTable(f.pages, i) ? "table" : "–", f.level >= 1 && i === outer ? (lost && f.level === 1 ? "out" : "active") : "idle", 90, i === 0 ? "outer table" : undefined)),
      ...(f.level >= 2
        ? Array.from({ length: GROUP }, (_, i) => box(`inner-${i}`, 250, row(i), f.pages[outer * GROUP + i] === undefined ? "–" : String(f.pages[outer * GROUP + i]), i === inner ? (lost ? "out" : "active") : "idle", 80, i === 0 ? "inner table" : undefined))
        : []),
      ...(f.physical === null ? [] : [box("physical", 385, 390, String(f.physical), "done", 80, "physical")]),
    ],
    edges: [
      ...(f.level >= 2 ? [{ key: "to-inner", from: [138, row(outer)] as const, to: [204, row(0)] as const, state: "active" as const, arrow: true }] : []),
      ...(f.physical === null ? [] : [{ key: "to-physical", from: [292, row(inner)] as const, to: [342, 388] as const, state: "active" as const, arrow: true }]),
    ],
    texts: Array.from({ length: GROUP }, (_, i) => ({ key: `row-${i}`, x: 32, y: row(i) + 5, text: String(i) })),
  };
}

const describeTwoLevel = (f: TwoLevelStep) => {
  const { outer, inner, offset } = partsOf(f.address);
  return `Address ${f.address}.${f.split ? ` Outer index ${outer}, inner index ${inner}, offset ${offset}.` : ""} In memory: ${listText(Object.entries(f.pages).map(([p, x]) => `page ${p} in frame ${x}`))}.${f.physical === null ? "" : ` Physical address ${f.physical}.`}`;
};

function readPages(values: readonly string[], field: number): Record<number, number> {
  const pages: Record<number, number> = {};
  const text = (values[field] ?? "").trim();
  if (text === "") return pages;
  for (const part of text.split(/\s*,\s*/)) {
    const match = /^(\d{1,2})\s*-\s*(\d{1,2})$/.exec(part);
    const [page, frame] = [Number(match?.[1]), Number(match?.[2])];
    if (!match || page > 15 || frame > 15) throw new FieldError(field, `"${part.slice(0, 20)}" was not understood. Write page-frame, such as 9-6, with numbers from 0 to 15.`);
    if (pages[page] !== undefined) throw new FieldError(field, `Page ${page} is listed twice.`);
    if (Object.values(pages).includes(frame)) throw new FieldError(field, `Frame ${frame} is used twice. A frame holds one page.`);
    pages[page] = frame;
  }
  return pages;
}

export function randomPages(r: () => number, count: number): Record<number, number> {
  const [from, to] = [distinct(r, count, 0, 15), distinct(r, count, 0, 15)];
  return Object.fromEntries(from.map((p, i) => [p, to[i]!]));
}

const TABLE = "5, 2, 7, -, 0, 9";
const SPARSE = "0-5, 1-2, 9-6, 10-3";

export const TRANSLATION_SIMULATORS = {
  "page-table": defineSimulator({
    pseudocode: ["page = address ÷ size, offset = rest", "if there is no such page: stop", "look up the page in the table", "  not in memory: page fault", "  physical = frame × size + offset"],
    fields: [
      { label: "Page table", help: `The frame of page 0, 1, 2 and so on, up to ${MAX_PAGES} pages. Use - for a page that is not in memory.` },
      { label: "Virtual address", help: "From 0 to 32767." },
      { label: "Page size", help: PAGE_SIZES.join(", ") + "." },
    ],
    presets: [
      { label: "In memory", values: [TABLE, "2100", "1024"] },
      { label: "Page fault", values: [TABLE, "3500", "1024"] },
      { label: "Not a valid address", values: [TABLE, "9000", "1024"] },
      { label: "Small pages", values: [TABLE, "75", "16"] },
    ],
    random: (r) => {
      const count = pickInt(r, 4, 6);
      const size = PAGE_SIZES[pickInt(r, 1, 3)]!;
      const table = distinct(r, count, 0, 15).map((f) => (r() < 0.2 ? "-" : String(f)));
      return [table.join(", "), String(pickInt(r, 0, count * size - 1)), String(size)];
    },
    legend: [
      { state: "active", text: "In use now" },
      { state: "done", text: "Result" },
      { state: "out", text: "Not known, or not in memory" },
    ],
    read: (v) => ({ table: readTable(v, 0), address: readNumber(v, 1, 0, 32767), size: readSize(v, 2) }),
    simulate: translate,
    draw: drawLookup,
    describe: describeLookup,
    counts: (f: LookupStep) => [["Memory reads", f.reads]] as const,
  }),
  tlb: defineSimulator({
    pseudocode: ["look for the page in the TLB", "  hit: read the data", "  miss: read the page table,", "    then the data, and keep the entry"],
    fields: [
      { label: "Pages needed", help: "In order, up to 12 pages from 0 to 99." },
      { label: "TLB entries", help: "From 1 to 5." },
    ],
    presets: [
      { label: "A small loop", values: ["1, 2, 1, 2, 1, 2, 1, 2", "2"] },
      { label: "A loop that does not fit", values: ["1, 2, 3, 1, 2, 3, 1, 2, 3", "2"] },
      { label: "Mixed", values: ["1, 2, 1, 3, 1, 2, 4, 1", "3"] },
    ],
    random: (r) => [Array.from({ length: 10 }, () => pickInt(r, 1, 5)).join(", "), String(pickInt(r, 2, 4))],
    legend: [
      { state: "active", text: "Page needed now" },
      { state: "done", text: "Hit" },
      { state: "new", text: "Just added" },
      { state: "out", text: "Empty" },
    ],
    read: (v) => {
      const pages = readList(v, 0, 12);
      if (pages.length === 0 || pages.some((p) => p < 0)) throw new FieldError(0, "Enter at least one page, from 0 to 99.");
      return { pages, entries: readNumber(v, 1, 1, 5) };
    },
    simulate: runCache,
    draw: drawCache,
    describe: describeCache,
    counts: (f: CacheStep) => [["Hits", f.results.filter(Boolean).length], ["Misses", f.results.filter((x) => !x).length], ["Total time (ns)", f.time]] as const,
  }),
  "two-level": defineSimulator({
    pseudocode: ["split into outer, inner, offset", "read the outer table", "  no inner table: page fault", "read the inner table", "  not in memory: page fault", "  physical = frame × 16 + offset"],
    fields: [
      { label: "Pages in memory", help: "Page and frame, such as 9-6. Both from 0 to 15." },
      { label: "Virtual address", help: "From 0 to 255." },
    ],
    presets: [
      { label: "In memory", values: [SPARSE, "155"] },
      { label: "No inner table", values: [SPARSE, "80"] },
      { label: "Page not in memory", values: [SPARSE, "40"] },
    ],
    random: (r) => {
      const pages = randomPages(r, 5);
      const known = Object.keys(pages).map(Number);
      const page = r() < 0.7 ? known[pickInt(r, 0, known.length - 1)]! : pickInt(r, 0, 15);
      return [Object.entries(pages).map((x) => x.join("-")).join(", "), String(page * TWO_LEVEL_PAGE + pickInt(r, 0, 15))];
    },
    legend: [
      { state: "active", text: "In use now" },
      { state: "done", text: "Result" },
      { state: "out", text: "Not known, or not in memory" },
    ],
    read: (v) => ({ pages: readPages(v, 0), address: readNumber(v, 1, 0, 255) }),
    simulate: translateTwoLevel,
    draw: drawTwoLevel,
    describe: describeTwoLevel,
    counts: (f: TwoLevelStep) => [["Memory reads", f.reads], ["Inner tables stored", [0, 1, 2, 3].filter((i) => hasTable(f.pages, i)).length]] as const,
  }),
};
