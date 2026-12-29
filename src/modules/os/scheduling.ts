import type { Step } from "@/engine/simulation/types";
import { FieldError, defineSimulator, pickInt, readList, readNumber, type NodeState, type Scene } from "../simulator";

export const MAX_PROCESSES = 5;
const MAX_ARRIVAL = 12;
const MAX_BURST = 9;
const MAX_TOTAL = 24;

/** `id` is 1 for P1, and so on. */
export interface Process {
  id: number;
  arrival: number;
  burst: number;
}

export interface Segment {
  /** Null while the processor is idle. */
  id: number | null;
  start: number;
  end: number;
}

export interface ScheduleFrame extends Step {
  processes: readonly Process[];
  time: number;
  running: number | null;
  /** Waiting processes. For round robin, in queue order. */
  ready: readonly number[];
  /** Time each process still needs, by id. */
  left: Readonly<Record<number, number>>;
  /** When each finished process ended, by id. */
  finished: Readonly<Record<number, number>>;
  segments: readonly Segment[];
}

export const SCHEDULER_IDS = ["fcfs", "sjf", "srtf", "rr"] as const;
export type SchedulerId = (typeof SCHEDULER_IDS)[number];

interface Input {
  processes: readonly Process[];
  /** Only used by round robin. */
  slice: number;
}

const names = (ids: readonly number[]) => (ids.length === 0 ? "none" : ids.map((id) => `P${id}`).join(", "));
const units = (n: number) => `${n} ${n === 1 ? "unit" : "units"}`;

/** Time spent ready but not running, up to this step. */
export function waitingTime(f: ScheduleFrame, id: number): number {
  const p = f.processes.find((x) => x.id === id)!;
  return Math.max(0, (f.finished[id] ?? f.time) - p.arrival - (p.burst - f.left[id]!));
}
export const turnaroundTime = (f: ScheduleFrame, id: number) => f.finished[id]! - f.processes.find((x) => x.id === id)!.arrival;

/** Text such as 3 or 3.67. */
export const average = (values: readonly number[]) => String(Number((values.reduce((a, b) => a + b, 0) / values.length).toFixed(2)));

export function schedule(algorithm: SchedulerId, { processes, slice }: Input): ScheduleFrame[] {
  const frames: ScheduleFrame[] = [];
  const left = Object.fromEntries(processes.map((p) => [p.id, p.burst])) as Record<number, number>;
  const byId = Object.fromEntries(processes.map((p) => [p.id, p])) as Record<number, Process>;
  const finished: Record<number, number> = {};
  const segments: Segment[] = [];
  const arrivals = [...processes].sort((a, b) => a.arrival - b.arrival || a.id - b.id);
  let ready: number[] = [];
  let next = 0;
  let time = 0;
  let previous: number | null = null;

  const add = (line: number, description: string, running: number | null = null, prediction?: Step["prediction"]) =>
    frames.push({
      processes, time, running, line, description, ready: ready.filter((id) => id !== running),
      left: { ...left }, finished: { ...finished }, segments: segments.map((s) => ({ ...s })), ...(prediction ? { prediction } : {}),
    });
  /** Let in everyone who has arrived by now, in order of arrival. */
  const admit = () => {
    const from = next;
    while (next < arrivals.length && arrivals[next]!.arrival <= time) ready.push(arrivals[next++]!.id);
    return arrivals.slice(from, next).map((p) => p.id);
  };
  const run = (id: number, duration: number) => {
    const last = segments.at(-1);
    // The same process carrying on is one block, except in round robin, where every slice is its own.
    if (last && last.id === id && algorithm === "srtf") last.end += duration;
    else segments.push({ id, start: time, end: time + duration });
    time += duration;
    left[id]! -= duration;
  };
  const shortest = (value: (id: number) => number) =>
    ready.reduce((best, id) => {
      const [a, b] = [value(id), value(best)];
      if (a !== b) return a < b ? id : best;
      // Equal: stay with the one that is running, then the earlier arrival.
      if (id === previous || best === previous) return previous!;
      return byId[id]!.arrival < byId[best]!.arrival || (byId[id]!.arrival === byId[best]!.arrival && id < best) ? id : best;
    });

  admit();
  add(0, `${processes.length} ${processes.length === 1 ? "process needs" : "processes need"} the processor. At time 0, ready: ${names(ready)}.`);
  while (Object.keys(finished).length < processes.length) {
    if (ready.length === 0) {
      const { arrival } = arrivals[next]!;
      segments.push({ id: null, start: time, end: arrival });
      time = arrival;
      admit();
      previous = null;
      add(1, `Nobody is ready, so the processor is idle until time ${time}. Now ready: ${names(ready)}.`);
    }
    const id = algorithm === "sjf" ? shortest((x) => byId[x]!.burst) : algorithm === "srtf" ? shortest((x) => left[x]!) : ready[0]!;
    const options = [...ready].sort((a, b) => a - b);
    const ask = options.length > 1 ? { prompt: "Which process runs next?", options: options.map((x) => `P${x}`), answer: options.indexOf(id) } : undefined;
    add(2, `Time ${time}. Ready: ${names(ready)}. Choose who runs.`, null, ask);

    const why = {
      fcfs: `P${id} arrived first`,
      sjf: `P${id} has the shortest burst, ${units(byId[id]!.burst)}`,
      srtf: `P${id} has the least time left, ${units(left[id]!)}`,
      rr: `P${id} is at the front of the queue`,
    }[algorithm];
    const start = time;
    const upcoming = arrivals[next]?.arrival ?? Infinity;
    const duration = algorithm === "rr" ? Math.min(slice, left[id]!) : algorithm === "srtf" ? Math.min(left[id]!, upcoming - time) : left[id]!;
    ready = ready.filter((x) => x !== id);
    run(id, duration);
    const came = admit();
    const news = came.length ? ` ${names(came)} arrived meanwhile.` : "";
    if (left[id] === 0) {
      finished[id] = time;
      previous = null;
      add(3, `${why}. It runs from ${start} to ${time} and finishes.${news}`);
      continue;
    }
    previous = id;
    ready.push(id);
    if (algorithm === "rr") add(5, `${why}. It runs from ${start} to ${time}, uses up its slice and still needs ${units(left[id]!)}, so it goes to the back.${news}`);
    else add(3, `${why}. It runs from ${start} until ${names(came)} arrives at ${time}. It still needs ${units(left[id]!)}.`);
  }
  const end = frames.at(-1)!;
  const ids = processes.map((p) => p.id);
  add(0, `All done at time ${time}. Average waiting time: ${average(ids.map((x) => waitingTime(end, x)))}. Average turnaround time: ${average(ids.map((x) => turnaroundTime(end, x)))}.`);
  return frames;
}

const UNIT = 26;
const LEFT = 30;

function draw(f: ScheduleFrame): Scene {
  // Every method keeps the processor busy while anyone is ready, so they all end at the same time.
  const longest = [...f.processes].sort((a, b) => a.arrival - b.arrival).reduce((t, p) => Math.max(t, p.arrival) + p.burst, 0);
  const width = Math.max(400, LEFT * 2 + longest * UNIT, LEFT * 2 + f.processes.length * 74);
  const at = (t: number) => LEFT + t * UNIT;
  const stateOf = (p: Process): NodeState => (f.finished[p.id] !== undefined ? "done" : p.arrival > f.time ? "out" : f.running === p.id ? "active" : "new");
  const ticks = [...new Set([0, ...f.segments.flatMap((s) => [s.start, s.end])])];
  const gap = (width - LEFT * 2) / f.processes.length;
  return {
    width,
    height: 290,
    edges: [],
    nodes: [
      ...f.segments.map((s, i) => ({
        key: `block-${i}`,
        x: (at(s.start) + at(s.end)) / 2,
        y: 60,
        width: (s.end - s.start) * UNIT,
        label: s.id === null ? "" : `P${s.id}`,
        state: s.id === null ? ("out" as const) : i === f.segments.length - 1 && Object.keys(f.finished).length < f.processes.length ? ("active" as const) : ("idle" as const),
        shape: "box" as const,
      })),
      ...f.processes.map((p, i) => ({
        key: `process-${p.id}`,
        x: LEFT + gap * (i + 0.5),
        y: 185,
        label: `P${p.id}`,
        state: stateOf(p),
        shape: "circle" as const,
        below: f.finished[p.id] !== undefined ? `end ${f.finished[p.id]}` : p.arrival > f.time ? `at ${p.arrival}` : `left ${f.left[p.id]}`,
      })),
    ],
    texts: [
      { key: "title", x: width / 2, y: 22, text: "Who had the processor, by time" },
      ...ticks.map((t) => ({ key: `tick-${t}`, x: at(t), y: 104, text: String(t) })),
      { key: "processes", x: width / 2, y: 146, text: "Processes" },
      { key: "ready", x: width / 2, y: 272, text: `Ready: ${names(f.ready)}` },
    ],
  };
}

const describe = (f: ScheduleFrame) =>
  `Time ${f.time}. ${f.segments.length ? `So far: ${f.segments.map((s) => `${s.id === null ? "idle" : `P${s.id}`} from ${s.start} to ${s.end}`).join(", ")}.` : "Nothing has run yet."} Ready: ${names(f.ready)}. Finished: ${names(Object.keys(f.finished).map(Number))}.`;
const counts = (f: ScheduleFrame) =>
  [["Time", f.time], ["Finished", Object.keys(f.finished).length], ["Total waiting time", f.processes.reduce((n, p) => n + waitingTime(f, p.id), 0)]] as const;

function readProcesses(values: readonly string[]): Process[] {
  const [arrivals, bursts] = [readList(values, 0, MAX_PROCESSES), readList(values, 1, MAX_PROCESSES)];
  if (arrivals.length === 0) throw new FieldError(0, "Enter at least one arrival time.");
  if (arrivals.some((a) => a < 0 || a > MAX_ARRIVAL)) throw new FieldError(0, `Arrival times go from 0 to ${MAX_ARRIVAL}.`);
  if (bursts.length !== arrivals.length) throw new FieldError(1, `There are ${arrivals.length} arrival times and ${bursts.length} burst times. Each process needs one of each.`);
  if (bursts.some((b) => b < 1 || b > MAX_BURST)) throw new FieldError(1, `Burst times go from 1 to ${MAX_BURST}.`);
  if (bursts.reduce((a, b) => a + b, 0) > MAX_TOTAL) throw new FieldError(1, `The burst times add up to more than ${MAX_TOTAL}. Use smaller ones.`);
  return arrivals.map((arrival, i) => ({ id: i + 1, arrival, burst: bursts[i]! }));
}

export function randomProcesses(r: () => number, count = pickInt(r, 3, 4)): Process[] {
  return Array.from({ length: count }, (_, i) => ({ id: i + 1, arrival: i === 0 ? 0 : pickInt(r, 0, 5), burst: pickInt(r, 1, 6) }));
}

const FIELDS = [
  { label: "Arrival times", help: `For P1, P2 and so on. Up to ${MAX_PROCESSES}, from 0 to ${MAX_ARRIVAL}.` },
  { label: "Burst times", help: `Processor time needed, from 1 to ${MAX_BURST}.` },
];
const MIXED = ["0, 1, 2, 3", "7, 4, 1, 4"];
const PRESETS = [
  { label: "Mixed bursts", values: MIXED },
  { label: "Long one first", values: ["0, 0, 0", "9, 2, 1"] },
  { label: "With a gap", values: ["0, 6, 7", "3, 4, 2"] },
];
const random = (r: () => number) => {
  const list = randomProcesses(r);
  return [list.map((p) => p.arrival).join(", "), list.map((p) => p.burst).join(", ")];
};
const LEGEND = [
  { state: "active", text: "Last to run" },
  { state: "new", text: "Ready" },
  { state: "done", text: "Finished" },
  { state: "out", text: "Not arrived, or idle" },
] as const;

const simple = (id: SchedulerId, pseudocode: readonly string[]) =>
  defineSimulator({
    pseudocode, fields: FIELDS, presets: PRESETS, random, legend: LEGEND, draw, describe, counts,
    read: (v): Input => ({ processes: readProcesses(v), slice: 1 }),
    simulate: (input: Input) => schedule(id, input),
  });

export const SCHEDULING_SIMULATORS = {
  fcfs: simple("fcfs", ["while processes remain:", "  if none is ready: wait", "  choose the one that arrived first", "  run it until it finishes"]),
  sjf: simple("sjf", ["while processes remain:", "  if none is ready: wait", "  choose the shortest burst", "  run it until it finishes"]),
  srtf: simple("srtf", ["while processes remain:", "  if none is ready: wait", "  choose the least time left", "  run until done or a new arrival"]),
  rr: defineSimulator({
    pseudocode: ["while processes remain:", "  if none is ready: wait", "  take the front of the queue", "  run it for up to one time slice", "  new arrivals join the back", "  not finished: join the back too"],
    fields: [...FIELDS, { label: "Time slice", help: "From 1 to 9." }],
    presets: [
      ...PRESETS.map((p) => ({ label: p.label, values: [...p.values, "2"] })),
      { label: "Very long slice", values: [...MIXED, "9"] },
    ],
    random: (r) => [...random(r), String(pickInt(r, 1, 3))],
    legend: LEGEND, draw, describe, counts,
    read: (v): Input => ({ processes: readProcesses(v), slice: readNumber(v, 2, 1, 9) }),
    simulate: (input: Input) => schedule("rr", input),
  }),
};
