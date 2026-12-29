import { describe, expect, it } from "vitest";
import { LESSONS } from "@/content/catalogue";
import { QUESTIONS } from "@/content/lookup";
import { correctAnswerText, evaluate } from "@/engine/evaluation/evaluate";
import { seededRandom } from "../dsa/array-input";
import { pickInt } from "../simulator";
import { BELADY, PAGER_IDS, replacePages, type PagerId } from "./paging";
import { SCHEDULER_IDS, SCHEDULING_SIMULATORS, average, schedule, turnaroundTime, waitingTime, type Process, type SchedulerId } from "./scheduling";

const r = seededRandom(5);
const last = <T>(list: readonly T[]) => list[list.length - 1]!;
const make = (arrivals: number[], bursts: number[]): Process[] => arrivals.map((arrival, i) => ({ id: i + 1, arrival, burst: bursts[i]! }));
const end = (id: SchedulerId, processes: readonly Process[], slice = 1) => last(schedule(id, { processes, slice }));
const waits = (id: SchedulerId, processes: readonly Process[], slice = 1) => {
  const f = end(id, processes, slice);
  return processes.map((p) => waitingTime(f, p.id));
};
const sum = (v: readonly number[]) => v.reduce((a, b) => a + b, 0);
const MIXED = make([0, 1, 2, 3], [7, 4, 1, 4]);

/** A separate, slower version that advances one unit of time at a time. */
function tick(id: SchedulerId, processes: readonly Process[], slice: number): (number | null)[] {
  const left = new Map(processes.map((p) => [p.id, p.burst]));
  const line: (number | null)[] = [];
  let queue: number[] = [];
  let current: number | null = null;
  let used = 0;
  for (let t = 0; [...left.values()].some((x) => x > 0); t++) {
    queue.push(...processes.filter((p) => p.arrival === t).map((p) => p.id));
    if (current !== null && left.get(current) === 0) current = null;
    if (id === "rr" && current !== null && used === slice) {
      queue.push(current);
      current = null;
    }
    const key = (x: number) => (id === "sjf" || id === "srtf" ? left.get(x)! : 0);
    const best = () => queue.reduce((a, b) => {
      const [p, q] = [a, b].map((x) => processes[x - 1]!) as [Process, Process];
      return key(b) < key(a) || (key(b) === key(a) && id !== "rr" && (q.arrival < p.arrival || (q.arrival === p.arrival && b < a))) ? b : a;
    });
    if (id === "srtf" && current !== null && queue.length && key(best()) < key(current)) {
      queue.push(current);
      current = null;
    }
    if (current === null && queue.length) {
      const chosen = id === "rr" ? queue[0]! : best();
      current = chosen;
      queue = queue.filter((x) => x !== chosen);
      used = 0;
    }
    line.push(current);
    if (current !== null) {
      left.set(current, left.get(current)! - 1);
      used++;
    }
  }
  return line;
}

describe("CPU scheduling", () => {
  it.each(SCHEDULER_IDS)("%s agrees with a unit-by-unit version", (id) => {
    for (let i = 0; i < 400; i++) {
      const n = pickInt(r, 1, 5);
      const processes = make(Array.from({ length: n }, () => pickInt(r, 0, 12)), Array.from({ length: n }, () => pickInt(r, 1, 5)));
      const slice = pickInt(r, 1, 4);
      const f = end(id, processes, slice);
      const line = f.segments.flatMap((s) => Array.from({ length: s.end - s.start }, () => s.id));
      expect(line, JSON.stringify({ processes, slice })).toEqual(tick(id, processes, slice));
      for (const p of processes) {
        expect(waitingTime(f, p.id)).toBe(turnaroundTime(f, p.id) - p.burst);
        expect(waitingTime(f, p.id)).toBeGreaterThanOrEqual(0);
        expect(f.finished[p.id]).toBe(line.lastIndexOf(p.id) + 1);
      }
      f.segments.forEach((s, j) => expect(s.start).toBe(j ? f.segments[j - 1]!.end : 0));
    }
  });

  it("supports what the lessons claim", () => {
    const together = make([0, 0, 0], [9, 2, 1]);
    expect(waits("fcfs", together)).toEqual([0, 9, 11]);
    expect(average(waits("fcfs", together))).toBe("6.67");
    expect(waits("sjf", together)).toEqual([3, 1, 0]);
    expect(average(waits("sjf", together))).toBe("1.33");
    expect(average(waits("fcfs", make([0, 0, 0], [1, 2, 9])))).toBe("1.33");
    expect(waits("srtf", make([0, 2], [7, 3]))).toEqual([3, 0]);
    expect(end("rr", make([0, 0], [5, 3]), 2).segments.map((s) => [s.id, s.end])).toEqual([[1, 2], [2, 4], [1, 6], [2, 7], [1, 8]]);
    for (let i = 0; i < 100; i++) {
      const processes = make(Array(4).fill(0), Array.from({ length: 4 }, () => pickInt(r, 1, 6)));
      const [fcfs, sjf, srtf, rr] = (["fcfs", "sjf", "srtf", "rr"] as const).map((id) => sum(waits(id, processes, 2)));
      expect(sjf).toBeLessThanOrEqual(Math.min(fcfs!, rr!));
      expect(end("srtf", processes).segments).toEqual(end("sjf", processes).segments);
      expect(srtf).toBe(sjf);
      expect(end("rr", processes, 9).segments).toEqual(end("fcfs", processes).segments);
      const later = processes.map((p) => ({ ...p, arrival: pickInt(r, 0, 6) }));
      expect(sum(waits("srtf", later))).toBeLessThanOrEqual(Math.min(...(["fcfs", "sjf", "rr"] as const).map((id) => sum(waits(id, later, 2)))));
    }
  });

  it("explains processes it cannot schedule", () => {
    const run = (...v: string[]) => () => SCHEDULING_SIMULATORS.fcfs.run(v);
    expect(run("", "")).toThrow("at least one");
    expect(run("0, 1", "3")).toThrow("2 arrival times and 1 burst");
    expect(run("0", "0")).toThrow("from 1 to 9");
    expect(run("-1", "2")).toThrow("from 0 to 12");
    expect(run("0, 0, 0", "9, 9, 9")).toThrow("more than 24");
  });
});

const faults = (id: PagerId, references: readonly number[], frames: number) => last(replacePages(id, { references, frames })).faults;

/** The fewest faults possible, found by trying every choice. */
function fewest(references: readonly number[], frames: number, at = 0, memory: readonly number[] = []): number {
  if (at === references.length) return 0;
  const page = references[at]!;
  if (memory.includes(page)) return fewest(references, frames, at + 1, memory);
  if (memory.length < frames) return 1 + fewest(references, frames, at + 1, [...memory, page]);
  return 1 + Math.min(...memory.map((out) => fewest(references, frames, at + 1, [...memory.filter((p) => p !== out), page])));
}

describe("page replacement", () => {
  it("agrees with separate versions of each method", () => {
    for (let i = 0; i < 300; i++) {
      const references = Array.from({ length: pickInt(r, 1, 10) }, () => pickInt(r, 1, 5));
      const frames = pickInt(r, 1, 4);
      const expected = { fifo: 0, lru: 0 };
      for (const id of ["fifo", "lru"] as const) {
        let memory: number[] = [];
        for (const page of references) {
          const hit = memory.includes(page);
          if (!hit) expected[id]++;
          if (hit && id === "fifo") continue;
          memory = [...memory.filter((p) => p !== page), page].slice(-frames);
        }
        expect(faults(id, references, frames)).toBe(expected[id]);
      }
      expect(faults("optimal", references, frames)).toBe(fewest(references, frames));
      expect(faults("lru", references, frames + 1)).toBeLessThanOrEqual(expected.lru);
    }
  });

  it("shows Belady's anomaly for FIFO only", () => {
    const row = (id: PagerId) => [faults(id, BELADY, 3), faults(id, BELADY, 4)];
    expect(PAGER_IDS.map(row)).toEqual([[9, 10], [10, 8], [7, 6]]);
  });

  it("matches the worked examples", () => {
    expect(faults("fifo", [1, 2, 3, 1, 4, 1], 3)).toBe(5);
    expect(faults("lru", [1, 2, 3, 1, 4, 1], 3)).toBe(4);
    expect(faults("optimal", [1, 2, 3, 1, 4, 1, 2], 3)).toBe(4);
  });

  it("predicts the page that is really replaced", () => {
    for (const id of PAGER_IDS) {
      replacePages(id, { references: BELADY, frames: 3 }).forEach((f, i, all) => {
        if (f.prediction?.prompt !== "Which page is replaced?") return;
        const page = Number(f.prediction.options[f.prediction.answer]!.slice(5));
        expect(f.memory).toContain(page);
        expect(all[i + 2]!.memory).not.toContain(page);
      });
    }
  });
});

describe("question bank", () => {
  const victim = (id: PagerId, references: number[], at: number) => {
    const steps = replacePages(id, { references, frames: 3 }).filter((f) => f.at === at);
    return steps[0]!.memory.find((p) => !last(steps).memory.includes(p))!;
  };
  const SMALL = [1, 2, 3, 1, 4, 1, 5];
  const expected: Record<string, number | readonly number[]> = {
    "fcfs-wait": waits("fcfs", MIXED)[2]!,
    "fcfs-turnaround": turnaroundTime(end("fcfs", make([0, 4], [9, 3])), 2),
    "sjf-order": end("sjf", MIXED).segments.map((s) => s.id!),
    "sjf-average": sum(waits("sjf", make([0, 0, 0], [6, 2, 4]))),
    "srtf-finish": end("srtf", MIXED).finished[1]!,
    "rr-finish": end("rr", make([0, 0, 0], [5, 3, 1]), 2).finished[2]!,
    // With everyone always needing a full slice, the gap between P1's first two turns.
    "rr-max-wait": (() => { const s = end("rr", make(Array(5).fill(0), Array(5).fill(8)), 4).segments.filter((x) => x.id === 1); return s[1]!.start - s[0]!.end; })(),
    "fifo-faults": faults("fifo", SMALL, 3),
    "fifo-anomaly": faults("fifo", BELADY, 4),
    "lru-faults": faults("lru", SMALL, 3),
    "lru-victim": victim("lru", [4, 7, 2, 4, 7, 9], 5),
    "optimal-faults": faults("optimal", BELADY, 3),
    "optimal-victim": victim("optimal", [1, 2, 3, 4, 2, 1, 2, 3, 1], 3),
  };
  const topics = LESSONS.filter((l) => l.subjectId === "os").map((l) => l.topicId);
  const mine = QUESTIONS.filter((q) => topics.includes(q.topicId));

  it("has every computed answer confirmed by the simulation engine", () => {
    const computed = mine.filter((q) => q.type === "numeric" || q.type === "sequence");
    expect(computed.map((q) => q.id).sort()).toEqual(Object.keys(expected).sort());
    for (const q of computed) if ("correct" in q) expect(q.correct, q.id).toEqual(expected[q.id]);
  });

  it("gives working feedback on every listed mistake", () => {
    for (const q of mine) {
      const right = q.type === "mcq" ? q.correct : q.type === "boolean" ? String(q.correct) : correctAnswerText(q);
      expect(evaluate(q, right).status, q.id).toBe("correct");
      for (const m of q.mistakes) expect(evaluate(q, String(m.answer)), q.id).toEqual({ status: "incorrect", feedback: m.why });
      if (q.type === "mcq") expect(q.mistakes.length, q.id).toBe(q.options.length - 1);
    }
  });
});
