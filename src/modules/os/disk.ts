import type { Step } from "@/engine/simulation/types";
import { FieldError, defineSimulator, distinct, listText, pickInt, readNumber, type Scene } from "../simulator";

export const LAST_CYLINDER = 199;
const MAX_REQUESTS = 8;

export const DISK_IDS = ["disk-fcfs", "sstf", "scan", "c-scan"] as const;
export type DiskId = (typeof DISK_IDS)[number];

export interface DiskInput {
  /** In order of arrival, all different. */
  requests: readonly number[];
  head: number;
  /** Only used by SCAN. */
  up: boolean;
}

interface Stop {
  cylinder: number;
  /** False where the head only turns round or jumps back. */
  request: boolean;
}

export interface DiskStep extends Step {
  /** Where the head has been, starting with its first position. */
  stops: readonly Stop[];
  waiting: readonly number[];
  moved: number;
  rows: number;
}

const up = (a: number, b: number) => a - b;

/** The whole route. SCAN and C-SCAN only go on to the edge of the disk if there is work left on the other side. */
function route(id: DiskId, { requests, head, up: rising }: DiskInput): Stop[] {
  const stop = (cylinder: number, request = true): Stop => ({ cylinder, request });
  const edge = (cylinder: number, before: readonly number[]) => (before.at(-1) === cylinder ? [] : [stop(cylinder, false)]);
  const sorted = [...requests].sort(up);
  if (id === "disk-fcfs") return requests.map((r) => stop(r));
  if (id === "sstf") {
    const left = [...requests];
    const out: Stop[] = [];
    for (let at = head; left.length > 0; ) {
      // `reduce` keeps the earlier request in a tie.
      const next = left.reduce((best, r) => (Math.abs(r - at) < Math.abs(best - at) ? r : best));
      left.splice(left.indexOf(next), 1);
      out.push(stop(next));
      at = next;
    }
    return out;
  }
  if (id === "c-scan") {
    const first = sorted.filter((r) => r >= head);
    const rest = sorted.filter((r) => r < head);
    if (rest.length === 0) return first.map((r) => stop(r));
    return [...first.map((r) => stop(r)), ...edge(LAST_CYLINDER, first.length ? first : [head]), ...(rest[0] === 0 ? [] : [stop(0, false)]), ...rest.map((r) => stop(r))];
  }
  const first = rising ? sorted.filter((r) => r >= head) : sorted.filter((r) => r <= head).reverse();
  const rest = rising ? sorted.filter((r) => r < head).reverse() : sorted.filter((r) => r > head);
  if (rest.length === 0) return first.map((r) => stop(r));
  return [...first.map((r) => stop(r)), ...edge(rising ? LAST_CYLINDER : 0, first.length ? first : [head]), ...rest.map((r) => stop(r))];
}

export function moveHead(id: DiskId, input: DiskInput): DiskStep[] {
  const { requests, head } = input;
  const frames: DiskStep[] = [];
  const stops: Stop[] = [{ cylinder: head, request: false }];
  let waiting = [...requests];
  let moved = 0;
  const rows = requests.length + (id === "scan" ? 2 : id === "c-scan" ? 3 : 1);
  const add = (line: number, description: string, prediction?: Step["prediction"]) =>
    frames.push({ line, description, stops: [...stops], waiting: [...waiting], moved, rows, ...(prediction ? { prediction } : {}) });

  add(0, `The head is at cylinder ${head}. ${requests.length} ${requests.length === 1 ? "request is" : "requests are"} waiting.`);
  for (const { cylinder, request } of route(id, input)) {
    const at = stops.at(-1)!.cylinder;
    const [below, above] = [waiting.filter((r) => r < at).sort(up).at(-1), waiting.filter((r) => r > at).sort(up)[0]];
    const tie = id === "sstf" && below !== undefined && above !== undefined && at - below === above - at;
    const options = [...new Set([cylinder, below, above, waiting[0]].filter((x) => x !== undefined))].sort(up);
    add(1, `Waiting: ${listText(waiting)}. Where does the head go from ${at}?`,
      options.length > 1 && !tie ? { prompt: "Which cylinder comes next?", options: options.map(String), answer: options.indexOf(cylinder) } : undefined);
    const distance = Math.abs(cylinder - at);
    moved += distance;
    stops.push({ cylinder, request });
    if (request) waiting = waiting.filter((r) => r !== cylinder);
    const why = !request
      ? cylinder === 0 && id === "c-scan"
        ? "Jump back to cylinder 0 without serving anything on the way"
        : `No more requests this way, but some are left. Go on to the edge, cylinder ${cylinder}`
      : {
          "disk-fcfs": `${cylinder} has waited longest`,
          sstf: tie ? `${below} and ${above} are equally near, and ${cylinder} has waited longer` : `${cylinder} is nearest`,
          scan: `${cylinder} is next in this direction`,
          "c-scan": `${cylinder} is the next one up`,
        }[id];
    add(request ? 2 : 3, `${why}. The head moves ${distance} ${distance === 1 ? "cylinder" : "cylinders"}.`);
  }
  add(0, `All requests are served. The head moved ${moved} cylinders in total.`);
  return frames;
}

const LEFT = 40;
const TRACK = 380;

function draw(f: DiskStep): Scene {
  const x = (c: number) => LEFT + (c / LAST_CYLINDER) * TRACK;
  const y = (i: number) => 75 + i * 50;
  return {
    width: LEFT * 2 + TRACK,
    height: y(f.rows - 1) + 75,
    nodes: f.stops.map((s, i) => ({
      key: String(i), x: x(s.cylinder), y: y(i), label: String(s.cylinder), shape: "circle" as const,
      state: i === f.stops.length - 1 ? ("active" as const) : s.request ? ("done" as const) : ("out" as const),
    })),
    // No arrowheads: time always runs from top to bottom.
    edges: f.stops.slice(1).map((s, i) => ({
      key: `move-${i}`,
      from: [x(f.stops[i]!.cylinder), y(i)] as const,
      to: [x(s.cylinder), y(i + 1)] as const,
      arrow: false,
      state: s.request ? ("idle" as const) : ("out" as const),
    })),
    texts: [
      { key: "start", x: LEFT, y: 24, text: "0" },
      { key: "title", x: LEFT + TRACK / 2, y: 24, text: "Cylinder" },
      { key: "end", x: LEFT + TRACK, y: 24, text: String(LAST_CYLINDER) },
      { key: "waiting", x: LEFT + TRACK / 2, y: y(f.rows - 1) + 60, text: `Waiting: ${listText(f.waiting)}` },
    ],
  };
}

const describe = (f: DiskStep) => `The head has gone to cylinders ${listText(f.stops.map((s) => s.cylinder))}. Still waiting: ${listText(f.waiting)}. Moved ${f.moved} cylinders.`;

function readRequests(values: readonly string[]): number[] {
  const parts = (values[0] ?? "").trim().split(/\s*,\s*|\s+/);
  const requests = parts.map((part) => {
    if (!/^\d{1,3}$/.test(part) || Number(part) > LAST_CYLINDER) throw new FieldError(0, `Enter cylinders from 0 to ${LAST_CYLINDER}, separated by commas.`);
    return Number(part);
  });
  if (requests.length > MAX_REQUESTS) throw new FieldError(0, `Use at most ${MAX_REQUESTS} requests.`);
  const twice = requests.find((x, i) => requests.indexOf(x) !== i);
  if (twice !== undefined) throw new FieldError(0, `${twice} is there twice. Enter each cylinder once.`);
  return requests;
}

/** The request list most textbooks use, with the head at 53. */
export const CLASSIC_REQUESTS = [98, 183, 37, 122, 14, 124, 65, 67];

const FIELDS = [
  { label: "Requests", help: `Cylinders from 0 to ${LAST_CYLINDER}, in order of arrival. Up to ${MAX_REQUESTS}.` },
  { label: "Head starts at", help: `From 0 to ${LAST_CYLINDER}.` },
];
const PRESETS = [
  { label: "The textbook example", values: [CLASSIC_REQUESTS.join(", "), "53"] },
  { label: "Far apart", values: ["190, 10, 180, 20, 170", "100"] },
  { label: "All on one side", values: ["120, 150, 110, 180", "100"] },
];
const random = (r: () => number) => [distinct(r, pickInt(r, 4, 7), 0, LAST_CYLINDER).join(", "), String(pickInt(r, 30, 170))];
const PSEUDOCODE: Record<DiskId, string> = {
  "disk-fcfs": "  take the oldest request",
  sstf: "  take the nearest request",
  scan: "  take the next one in this direction",
  "c-scan": "  take the next one going up",
};
const counts = (f: DiskStep) => [["Cylinders moved", f.moved], ["Still waiting", f.waiting.length]] as const;
const PLAIN = [
  { state: "active", text: "Head is here" },
  { state: "done", text: "Request served" },
  { state: "out", text: "Start" },
] as const;
const EDGES = [PLAIN[0], PLAIN[1], { state: "out", text: "Start, or edge of the disk" }] as const;

const simple = (id: Exclude<DiskId, "scan">) =>
  defineSimulator({
    pseudocode: ["while requests are waiting:", PSEUDOCODE[id], "  move the head there and serve it", ...(id === "c-scan" ? ["  none left above: to the edge, then to 0"] : [])],
    fields: FIELDS, presets: PRESETS, random, draw, describe, legend: id === "c-scan" ? EDGES : PLAIN, counts,
    read: (v): DiskInput => ({ requests: readRequests(v), head: readNumber(v, 1, 0, LAST_CYLINDER), up: true }),
    simulate: (input: DiskInput) => moveHead(id, input),
  });
export const DISK_SIMULATORS = {
  "disk-fcfs": simple("disk-fcfs"),
  sstf: simple("sstf"),
  scan: defineSimulator({
    pseudocode: ["while requests are waiting:", PSEUDOCODE.scan, "  move the head there and serve it", "  none left: go to the edge and turn"],
    fields: [...FIELDS, { label: "First direction", help: "up or down." }],
    presets: PRESETS.map((p, i) => ({ label: p.label, values: [...p.values, i === 0 ? "down" : "up"] })),
    random: (r) => [...random(r), r() < 0.5 ? "up" : "down"],
    draw, describe, counts,
    legend: EDGES,
    read: (v): DiskInput => {
      const direction = (v[2] ?? "").trim().toLowerCase();
      if (direction !== "up" && direction !== "down") throw new FieldError(2, "Write up or down.");
      return { requests: readRequests(v), head: readNumber(v, 1, 0, LAST_CYLINDER), up: direction === "up" };
    },
    simulate: (input: DiskInput) => moveHead("scan", input),
  }),
  "c-scan": simple("c-scan"),
};
