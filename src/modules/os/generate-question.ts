import type { Draft } from "../question-draft";
import { pickInt } from "../simulator";
import { PAGING_SIMULATORS, randomReferences, replacePages, type PagerId } from "./paging";
import { SCHEDULING_SIMULATORS, randomProcesses, schedule, turnaroundTime, waitingTime, type Process, type SchedulerId } from "./scheduling";

type Random = () => number;
type OsId = keyof (typeof SCHEDULING_SIMULATORS & typeof PAGING_SIMULATORS);

const last = <T>(list: readonly T[]) => list[list.length - 1]!;
const table = (list: readonly Process[]) => list.map((p) => `P${p.id} arrives at ${p.arrival} and needs ${p.burst}`).join(", ");
const blocks = (id: SchedulerId, processes: readonly Process[], slice = 1) => last(schedule(id, { processes, slice }));
const timeline = (f: ReturnType<typeof blocks>) => f.segments.map((s) => `${s.id === null ? "idle" : `P${s.id}`} ${s.start} to ${s.end}`).join(", ");

function pages(id: PagerId, name: string, rule: string, others: readonly (readonly [PagerId, string])[]) {
  return (r: Random): Draft => {
    const references = randomReferences(r, 9);
    const frames = 3;
    const end = last(replacePages(id, { references, frames }));
    return {
      type: "numeric",
      difficulty: "medium",
      text: `A program needs pages ${references.join(", ")} in that order. Memory has ${frames} empty frames. How many page faults does ${name} cause?`,
      correct: end.faults,
      hints: ["The first use of any page is always a fault.", rule],
      explanation: `The faults are at ${end.history.flatMap((h, i) => (h.fault ? [`number ${i + 1} (page ${references[i]})`] : [])).join(", ")}.`,
      mistakes: [
        { answer: end.hits, why: "That is the number of hits." },
        { answer: new Set(references).size, why: "That counts each page once. A page that was replaced causes a new fault when it is needed again." },
        ...others.map(([other, label]) => ({ answer: last(replacePages(other, { references, frames })).faults, why: `That is the result for ${label}.` })),
      ],
    };
  };
}

export const OS_DRAFTS: Record<OsId, (r: Random) => Draft> = {
  fcfs: (r) => {
    const processes = randomProcesses(r, 3);
    const f = blocks("fcfs", processes);
    const id = last(f.segments).id!;
    const wait = waitingTime(f, id);
    return {
      type: "numeric", difficulty: "easy",
      text: `First come, first served: ${table(processes)}. How long does P${id} wait before it runs?`,
      correct: wait,
      hints: ["Put the processes in order of arrival. The lower number goes first in a tie.", "Waiting time is the start time minus the arrival time."],
      explanation: `The order is ${timeline(f)}. P${id} starts at ${last(f.segments).start} and arrived at ${processes[id - 1]!.arrival}, so it waits ${wait}.`,
      mistakes: [
        { answer: turnaroundTime(f, id), why: "That is the turnaround time, which includes the time it runs." },
        { answer: last(f.segments).start, why: `That is when it starts. It only arrived at ${processes[id - 1]!.arrival}, so subtract that.` },
      ],
    };
  },
  sjf: (r) => {
    const processes = randomProcesses(r, 4);
    const f = blocks("sjf", processes);
    const order = f.segments.flatMap((s) => (s.id === null ? [] : [s.id]));
    const arrival = blocks("fcfs", processes).segments.flatMap((s) => (s.id === null ? [] : [s.id]));
    return {
      type: "sequence", difficulty: "medium",
      text: `Shortest job first, without interrupting: ${table(processes)}. In which order do they run? Enter the process numbers. In a tie, the earlier arrival goes first, then the lower number.`,
      correct: order,
      hints: ["At time 0, only processes that have already arrived can be chosen.", "Choose again each time a process finishes, from those that have arrived by then."],
      explanation: `The schedule is ${timeline(f)}.`,
      mistakes: [
        { answer: arrival, why: "That is the order of arrival, which is first come, first served." },
        { answer: [...processes].sort((a, b) => a.burst - b.burst || a.id - b.id).map((p) => p.id), why: "That sorts by burst time alone. A process cannot run before it has arrived." },
      ],
    };
  },
  srtf: (r) => {
    for (;;) {
      const processes = randomProcesses(r, 3);
      const f = blocks("srtf", processes);
      // Only worth asking if someone is interrupted.
      const id = processes.find((p) => f.segments.filter((s) => s.id === p.id).length > 1)?.id;
      if (id === undefined) continue;
      return {
        type: "numeric", difficulty: "hard",
        text: `Shortest remaining time first: ${table(processes)}. At what time does P${id} finish?`,
        correct: f.finished[id]!,
        hints: ["Look again at every arrival: does the new process need less than the running one has left?", `P${id} is interrupted at least once.`],
        explanation: `The schedule is ${timeline(f)}.`,
        mistakes: [
          { answer: blocks("sjf", processes).finished[id]!, why: "That would be right without interruptions." },
          { answer: turnaroundTime(f, id), why: `That is the turnaround time. P${id} arrived at ${processes[id - 1]!.arrival}, so add that.` },
        ],
      };
    }
  },
  rr: (r) => {
    const processes = randomProcesses(r, 3).map((p) => ({ ...p, arrival: 0, burst: Math.max(2, p.burst) }));
    const slice = pickInt(r, 2, 3);
    const f = blocks("rr", processes, slice);
    const id = last(f.segments).id === 1 ? 2 : 1;
    return {
      type: "numeric", difficulty: "hard",
      text: `Round robin with a time slice of ${slice}. All processes arrive at 0, in the order P1, P2, P3. P1 needs ${processes[0]!.burst}, P2 needs ${processes[1]!.burst} and P3 needs ${processes[2]!.burst}. At what time does P${id} finish?`,
      correct: f.finished[id]!,
      hints: ["Draw the timeline one slice at a time.", "A process that needs less than a full slice gives up the processor early."],
      explanation: `The schedule is ${timeline(f)}.`,
      mistakes: [
        { answer: blocks("fcfs", processes).finished[id]!, why: "That is first come, first served, where nobody is interrupted." },
        { answer: last(f.segments).end, why: "That is when the last process finishes." },
      ],
    };
  },
  fifo: pages("fifo", "FIFO", "FIFO replaces the page that was loaded first. Using a page again does not change that.", [["lru", "LRU"], ["optimal", "the optimal method"]]),
  lru: pages("lru", "LRU", "LRU replaces the page that was used longest ago. A hit counts as a use.", [["fifo", "FIFO"], ["optimal", "the optimal method"]]),
  optimal: pages("optimal", "optimal replacement", "Look ahead: replace the page whose next use is furthest away, or that is never used again.", [["fifo", "FIFO"], ["lru", "LRU"]]),
};
