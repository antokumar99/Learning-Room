import type { Draft } from "../question-draft";
import { distinct, pickInt } from "../simulator";
import { DEADLOCK_SIMULATORS, checkSafety, findDeadlock, processesOf, randomBank, randomHoldings } from "./deadlock";
import { DISK_SIMULATORS, LAST_CYLINDER, moveHead, type DiskId } from "./disk";
import { PAGING_SIMULATORS, randomReferences, replacePages, type PagerId } from "./paging";
import { SCHEDULING_SIMULATORS, randomProcesses, schedule, turnaroundTime, waitingTime, type Process, type SchedulerId } from "./scheduling";

import { MEMORY_TIME, PAGE_SIZES, TLB_TIME, TRANSLATION_SIMULATORS, TWO_LEVEL_PAGE, partsOf, randomPages, translate, translateTwoLevel, runCache } from "./translation";

type Random = () => number;
type OsId = keyof (typeof SCHEDULING_SIMULATORS & typeof PAGING_SIMULATORS & typeof DEADLOCK_SIMULATORS & typeof TRANSLATION_SIMULATORS & typeof DISK_SIMULATORS);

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

const moves = (f: ReturnType<typeof moveHead>[number]) => f.stops.map((s) => s.cylinder).join(", ");

function disk(id: DiskId, rule: string, hint: string) {
  return (r: Random): Draft => {
    const requests = distinct(r, 5, 1, LAST_CYLINDER - 1);
    const head = pickInt(r, 40, 160);
    const rising = id !== "scan" || r() < 0.5;
    const input = { requests, head, up: rising };
    const end = last(moveHead(id, input));
    const direct = Math.max(...requests, head) - Math.min(...requests, head);
    return {
      type: "numeric", difficulty: id === "disk-fcfs" ? "easy" : "medium",
      text: `A disk has cylinders 0 to ${LAST_CYLINDER}. The head is at ${head}, and requests arrived for ${requests.join(", ")}. ${rule}${id === "scan" ? ` The head first moves ${rising ? "up" : "down"}.` : ""} How many cylinders does the head move in total?`,
      correct: end.moved,
      hints: [hint, "Write down each stop, then add up the distances between them."],
      explanation: `The head goes ${moves(end)}. That adds up to ${end.moved}.`,
      mistakes: [
        ...(id === "disk-fcfs" ? [] : [{ answer: last(moveHead("disk-fcfs", input)).moved, why: "That is first come, first served." }]),
        ...(id === "sstf" ? [] : [{ answer: last(moveHead("sstf", input)).moved, why: "That is shortest seek time first." }]),
        { answer: direct, why: "That is the distance between the outermost points. The head also has to turn round or come back." },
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
  "deadlock-detection": (r) => {
    for (;;) {
      const h = randomHoldings(r, 5);
      const end = last(findDeadlock(h));
      if (end.stuck.length === 0) continue;
      return {
        type: "numeric", difficulty: "medium",
        text: `Each resource has one unit. ${processesOf(h).map((p) => `P${p} holds R${p}${h.waitsFor[p] === undefined ? "" : ` and waits for R${h.waitsFor[p]}`}`).join(". ")}. How many processes can never continue?`,
        correct: end.stuck.length,
        hints: ["Follow the arrows: who does each process wait for?", "A process that waits for someone in the circle is stuck as well."],
        explanation: `${end.circle.map((p) => `P${p}`).join(", ")} wait in a circle. In all, ${[...end.stuck].sort((a, b) => a - b).map((p) => `P${p}`).join(", ")} can never continue.`,
        mistakes: [
          { answer: end.circle.length, why: "That is the circle itself. Is anyone else waiting for a process in it?" },
          { answer: Object.keys(h.waitsFor).length, why: "Not everyone who waits is stuck. Some wait for a process that can finish." },
        ],
      };
    }
  },
  bankers: (r) => {
    for (;;) {
      const bank = randomBank(r, 1, 4);
      const end = last(checkSafety(bank));
      if (!end.safe) continue;
      const order = end.order.map((i) => i + 1);
      return {
        type: "sequence", difficulty: "hard",
        text: `One kind of resource, with ${bank.free[0]} free. ${bank.held.map((h, i) => `P${i + 1} holds ${h[0]} and may need ${bank.most[i]![0]} in total`).join(". ")}. Go through the processes from P1 to P4 again and again, and let each one finish as soon as it fits. In which order do they finish? Enter the process numbers.`,
        correct: order,
        hints: ["First work out what each may still need: the total minus what it holds.", "When a process finishes, it gives back everything it holds."],
        explanation: `Still needed: ${end.need.map((n, i) => `P${i + 1} ${n[0]}`).join(", ")}. The order is ${order.map((p) => `P${p}`).join(", ")}.`,
        mistakes: [
          { answer: [1, 2, 3, 4], why: "Check whether each one fits before letting it finish. If it does not, skip it until the next round." },
          { answer: end.need.map((n, i) => [n[0]!, i + 1] as const).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(([, i]) => i), why: "That goes by the smallest need. Here you go through them in number order." },
        ],
      };
    }
  },
  "page-table": (r) => {
    const size = PAGE_SIZES[pickInt(r, 1, 3)]!;
    const table = distinct(r, 5, 0, 12);
    const page = pickInt(r, 1, 4);
    const offset = pickInt(r, 1, size - 1);
    const end = last(translate({ address: page * size + offset, size, table }));
    return {
      type: "numeric", difficulty: "medium",
      text: `Pages are ${size} bytes long. Pages 0 to 4 are in frames ${table.join(", ")}. What is the physical address of virtual address ${end.address}?`,
      correct: end.physical!,
      hints: [`Divide ${end.address} by ${size}. The whole part is the page, and the rest is the offset.`, `It is page ${page}, offset ${offset}.`],
      explanation: `Page ${page} is in frame ${end.frame}. ${end.frame} × ${size} + ${offset} = ${end.physical}.`,
      mistakes: [
        { answer: end.address, why: "That is the virtual address. The page is in a different frame." },
        { answer: end.frame! * size, why: "That is where the frame starts. Add the offset." },
        { answer: end.frame! + offset, why: "Multiply the frame number by the page size before adding the offset." },
      ],
    };
  },
  tlb: (r) => {
    const pages = Array.from({ length: 8 }, () => pickInt(r, 1, 4));
    const entries = pickInt(r, 2, 3);
    const end = last(runCache({ pages, entries }));
    const hits = end.results.filter(Boolean).length;
    return {
      type: "numeric", difficulty: "medium",
      text: `A TLB has ${entries} entries and replaces the one used longest ago. A program needs pages ${pages.join(", ")} in that order. How many are hits, if the TLB starts empty?`,
      correct: hits,
      hints: ["The first use of a page is always a miss.", "Keep a list of the pages in the TLB, most recent first."],
      explanation: `The results are ${end.results.map((h) => (h ? "hit" : "miss")).join(", ")}. That is ${hits} ${hits === 1 ? "hit" : "hits"}, and ${end.time} ns in all, with ${TLB_TIME} ns for the TLB and ${MEMORY_TIME} ns for each memory read.`,
      mistakes: [
        { answer: pages.length - hits, why: "That is the number of misses." },
        { answer: pages.length - new Set(pages).size, why: "That would be right if the TLB had room for every page." },
      ],
    };
  },
  "two-level": (r) => {
    const pages = randomPages(r, 5);
    const page = Number(Object.keys(pages)[pickInt(r, 0, 4)]);
    const address = page * TWO_LEVEL_PAGE + pickInt(r, 1, 15);
    const { outer, inner, offset } = partsOf(address);
    const end = last(translateTwoLevel({ address, pages }));
    return {
      type: "numeric", difficulty: "hard",
      text: `An 8-bit address has 2 bits for the outer table, 2 for the inner table and 4 for the offset. Entry ${inner} of inner table ${outer} says frame ${pages[page]}. What is the physical address of virtual address ${address}?`,
      correct: end.physical!,
      hints: [`${address} in binary is ${address.toString(2).padStart(8, "0")}.`, "Pages are 2⁴ = 16 bytes long."],
      explanation: `The offset is ${offset}, so the address is ${pages[page]} × ${TWO_LEVEL_PAGE} + ${offset} = ${end.physical}.`,
      mistakes: [
        { answer: address, why: "That is the virtual address. Replace the page bits with the frame number." },
        { answer: pages[page]! + offset, why: "Multiply the frame number by the page size, 16, before adding the offset." },
      ],
    };
  },
  "disk-fcfs": disk("disk-fcfs", "They are served first come, first served.", "Take the requests in the order given."),
  sstf: disk("sstf", "The nearest request is always served next.", "After every move, look again for the nearest one."),
  scan: disk("scan", "The method is SCAN: when no request is left in one direction but others remain, the head goes on to the edge and turns.", "Do not forget the distance to the edge and back."),
  "c-scan": disk("c-scan", "The method is C-SCAN, moving up: after the last request above, the head goes to the edge, jumps to 0 and moves up again. The jump counts too.", `The jump from ${LAST_CYLINDER} to 0 is ${LAST_CYLINDER} cylinders.`),
};
