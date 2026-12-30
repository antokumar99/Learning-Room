import { describe, expect, it } from "vitest";
import { QUESTIONS } from "@/content/lookup";
import { correctAnswerText, evaluate } from "@/engine/evaluation/evaluate";
import { seededRandom } from "../dsa/array-input";
import { distinct, pickInt } from "../simulator";
import { SIMULATORS } from "../simulators";
import { CLASSIC_BANK, checkSafety, findDeadlock, processesOf, randomBank, type Bank, type Holdings } from "./deadlock";
import { CLASSIC_REQUESTS, DISK_IDS, moveHead, type DiskId, type DiskInput } from "./disk";
import { MEMORY_TIME, TLB_TIME, partsOf, randomPages, runCache, translate, translateTwoLevel } from "./translation";

const r = seededRandom(31);
const last = <T>(list: readonly T[]) => list[list.length - 1]!;
const sorted = (v: readonly number[]) => [...v].sort((a, b) => a - b);

describe("deadlock detection", () => {
  it("finds exactly the processes that can never finish", () => {
    for (let i = 0; i < 500; i++) {
      const h: Holdings = { heldBy: {}, waitsFor: {} };
      for (let res = 1; res <= 5; res++) if (r() < 0.7) (h.heldBy as Record<number, number>)[res] = pickInt(r, 1, 5);
      for (let p = 1; p <= 5; p++) {
        const res = pickInt(r, 1, 5);
        if (r() < 0.7 && h.heldBy[res] !== p) (h.waitsFor as Record<number, number>)[p] = res;
      }
      // Separate method: let whoever can finish do so, until nobody can.
      let left = processesOf(h);
      const held = { ...h.heldBy } as Record<number, number>;
      for (let changed = true; changed; ) {
        changed = false;
        for (const p of left) {
          const want = h.waitsFor[p];
          if (want !== undefined && held[want] !== undefined) continue;
          for (const res of Object.keys(held)) if (held[Number(res)] === p) delete held[Number(res)];
          left = left.filter((x) => x !== p);
          changed = true;
        }
      }
      const end = last(findDeadlock(h));
      expect(sorted(end.stuck), JSON.stringify(h)).toEqual(sorted(left));
      expect(sorted([...end.free, ...end.stuck])).toEqual(processesOf(h));
      expect(end.circle.length > 0).toBe(left.length > 0);
      end.circle.forEach((p, j) => expect(h.heldBy[h.waitsFor[p]!]).toBe(end.circle[(j + 1) % end.circle.length]));
    }
  });

  it("explains graphs it cannot use", () => {
    const run = (...v: string[]) => () => SIMULATORS["deadlock-detection"].run(v);
    expect(run("P1 R1, P2 R1", "")).toThrow("held twice");
    expect(run("P1 R1", "P1 R1")).toThrow("already holds");
    expect(run("P1 R1", "P1 R2, P1 R3")).toThrow("waits twice");
    expect(run("P9 R1", "")).toThrow("not understood");
    expect(run("", "")).toThrow("at least one");
  });
});

/** Can all of them finish in some order? Tries every order. */
function safeByTrying({ free, held, most }: Bank, left = held.map((_, i) => i)): boolean {
  return left.length === 0 || left.some((i) =>
    most[i]!.every((m, j) => m - held[i]![j]! <= free[j]!) &&
    safeByTrying({ free: free.map((x, j) => x + held[i]![j]!), held, most }, left.filter((x) => x !== i)));
}

describe("banker's algorithm", () => {
  it("agrees with trying every order", () => {
    const seen = new Set<boolean>();
    for (let i = 0; i < 400; i++) {
      const bank = randomBank(r, pickInt(r, 1, 3), pickInt(r, 1, 5));
      const end = last(checkSafety(bank));
      expect(end.safe).toBe(safeByTrying(bank));
      seen.add(end.safe!);
      // The order it gives has to work.
      let free = [...bank.free];
      for (const p of end.order) {
        expect(end.need[p]!.every((n, j) => n <= free[j]!)).toBe(true);
        free = free.map((x, j) => x + bank.held[p]![j]!);
      }
      expect(end.free).toEqual(free);
    }
    expect(seen.size).toBe(2);
  });

  it("gives the well-known answer for the textbook example", () => {
    const end = last(checkSafety(CLASSIC_BANK));
    expect(end.order.map((i) => i + 1)).toEqual([2, 4, 5, 1, 3]);
    expect(end.free).toEqual([10, 5, 7]);
    expect(last(checkSafety({ ...CLASSIC_BANK, free: [1, 0, 0] })).safe).toBe(false);
  });
});

describe("address translation", () => {
  it("matches a lookup byte by byte", () => {
    for (let i = 0; i < 300; i++) {
      const size = [16, 64, 256][pickInt(r, 0, 2)]!;
      const table = distinct(r, pickInt(r, 1, 8), 0, 20).map((f) => (r() < 0.2 ? null : f));
      const address = pickInt(r, 0, size * 9);
      let page = 0;
      let start = 0;
      while (start + size <= address) {
        start += size;
        page++;
      }
      const end = last(translate({ address, size, table }));
      const frame = table[page];
      expect([end.outcome, end.physical]).toEqual(frame === undefined ? ["outside", null] : frame === null ? ["fault", null] : ["found", frame * size + (address - start)]);
    }
  });

  it("gives the same result with two levels as with one", () => {
    for (let i = 0; i < 40; i++) {
      const pages = randomPages(r, pickInt(r, 1, 8));
      const table = Array.from({ length: 16 }, (_, p) => pages[p] ?? null);
      for (let address = 0; address < 256; address += 3) {
        const two = last(translateTwoLevel({ address, pages }));
        const one = last(translate({ address, size: 16, table }));
        expect([two.outcome, two.physical]).toEqual([one.outcome, one.physical]);
        const { outer, inner, offset } = partsOf(address);
        expect(parseInt([outer.toString(2).padStart(2, "0"), inner.toString(2).padStart(2, "0"), offset.toString(2).padStart(4, "0")].join(""), 2)).toBe(address);
      }
    }
  });

  it("counts TLB hits and time like a simple list of recent pages", () => {
    for (let i = 0; i < 300; i++) {
      const pages = Array.from({ length: pickInt(r, 1, 12) }, () => pickInt(r, 0, 5));
      const entries = pickInt(r, 1, 5);
      let recent: number[] = [];
      let time = 0;
      const results = pages.map((p) => {
        const hit = recent.includes(p);
        recent = [p, ...recent.filter((x) => x !== p)].slice(0, entries);
        time += TLB_TIME + MEMORY_TIME * (hit ? 1 : 2);
        return hit;
      });
      const end = last(runCache({ pages, entries }));
      expect([end.results, end.time]).toEqual([results, time]);
      expect(sorted(end.cache.filter((x) => x !== null))).toEqual(sorted(recent));
    }
  });
});

const total = (id: DiskId, requests: readonly number[], head: number, up = true) => last(moveHead(id, { requests, head, up })).moved;
const served = (id: DiskId, input: DiskInput) => last(moveHead(id, input)).stops.filter((s, i) => i > 0 && s.request).map((s) => s.cylinder);

/** The least possible movement, found by trying every order. */
const least = (requests: readonly number[], head: number): number =>
  requests.length === 0 ? 0 : Math.min(...requests.map((x) => Math.abs(x - head) + least(requests.filter((y) => y !== x), x)));

describe("disk scheduling", () => {
  it("gives the well-known totals for the textbook example", () => {
    expect(total("disk-fcfs", CLASSIC_REQUESTS, 53)).toBe(640);
    expect(total("sstf", CLASSIC_REQUESTS, 53)).toBe(236);
    expect(total("scan", CLASSIC_REQUESTS, 53, false)).toBe(236);
    expect(total("scan", CLASSIC_REQUESTS, 53, true)).toBe(331);
    expect(total("c-scan", CLASSIC_REQUESTS, 53)).toBe(382);
  });

  it("serves every request once, by the rule of each method", () => {
    for (let i = 0; i < 400; i++) {
      const requests = distinct(r, pickInt(r, 1, 6), 0, r() < 0.3 ? 12 : 199);
      const head = r() < 0.2 ? requests[0]! : pickInt(r, 0, 199);
      const up = r() < 0.5;
      const input = { requests, head, up };
      for (const id of DISK_IDS) {
        const { stops, moved } = last(moveHead(id, input));
        const order = served(id, input);
        expect(sorted(order)).toEqual(sorted(requests));
        expect(moved).toBe(stops.slice(1).reduce((n, s, j) => n + Math.abs(s.cylinder - stops[j]!.cylinder), 0));
        expect(moved).toBeGreaterThanOrEqual(least(requests, head));
        expect(new Set(stops.slice(1).map((s) => s.cylinder)).size, "no needless extra stop").toBe(stops.length - 1);
      }
      expect(served("disk-fcfs", input)).toEqual(requests);
      let at = head;
      let left = [...requests];
      for (const x of served("sstf", input)) {
        expect(Math.abs(x - at)).toBe(Math.min(...left.map((y) => Math.abs(y - at))));
        left = left.filter((y) => y !== x);
        at = x;
      }
      // Closed forms, worked out separately from the route.
      const [low, high] = [Math.min(...requests), Math.max(...requests)];
      expect(total("scan", requests, head, true)).toBe(low >= head ? high - head : 199 - head + (199 - low));
      expect(total("scan", requests, head, false)).toBe(high <= head ? head - low : head + high);
      const below = requests.filter((x) => x < head);
      expect(total("c-scan", requests, head)).toBe(below.length === 0 ? high - head : 199 - head + 199 + Math.max(...below));
    }
  });

  it("supports the claim that SSTF is not always best", () => {
    expect(total("sstf", [12, 7, 20], 10)).toBe(20);
    expect(least([12, 7, 20], 10)).toBe(16);
  });

  it("matches the worked examples", () => {
    const run = (id: DiskId) => total(id, [80, 20, 70], 50);
    expect(DISK_IDS.map(run)).toEqual([140, 90, 328, 368]);
  });
});

describe("question bank", () => {
  const classic = (id: DiskId, up = true) => total(id, CLASSIC_REQUESTS, 53, up);
  const one: Bank = { free: [3], held: [[5], [2], [2]], most: [[10], [4], [9]] };
  const lookup = (address: number, size: number, table = Array.from({ length: 8 }, (_, i) => i)) => last(translate({ address, size, table }));
  const loop = last(runCache({ pages: [1, 2, 1, 2, 1, 2, 1, 2, 1, 2], entries: 2 }));
  const deep = last(translateTwoLevel({ address: 155, pages: { 9: 6 } }));
  const expected: Record<string, number | readonly number[]> = {
    "deadlock-stuck": last(findDeadlock({ heldBy: { 1: 1, 2: 2, 3: 3 }, waitsFor: { 1: 2, 2: 3, 3: 1, 4: 1 } })).stuck.length,
    "bankers-need": checkSafety({ free: [0], held: [[2]], most: [[7]] })[0]!.need[0]![0]!,
    "bankers-return": checkSafety(one).find((f) => f.released)!.free[0]!,
    "bankers-order": last(checkSafety(one)).order.map((i) => i + 1),
    "translate-page": lookup(1000, 256).page!,
    "translate-offset": lookup(3000, 1024).offset!,
    "translate-physical": lookup(2100, 1024, [5, 2, 7, 4]).physical!,
    "tlb-hit-time": last(runCache({ pages: [1, 1], entries: 1 })).time - last(runCache({ pages: [1], entries: 1 })).time,
    "tlb-count": last(runCache({ pages: [1, 2, 1, 3, 1, 2], entries: 2 })).results.filter(Boolean).length,
    "tlb-average": loop.time / 10,
    "two-level-outer": partsOf(155).outer,
    "two-level-physical": deep.physical!,
    "two-level-reads": deep.reads,
    "disk-fcfs-small": total("disk-fcfs", [80, 20], 50),
    "disk-fcfs-classic": classic("disk-fcfs"),
    "sstf-order": served("sstf", { requests: CLASSIC_REQUESTS, head: 53, up: true }),
    "sstf-total": total("sstf", [80, 20, 70], 50),
    "scan-down": classic("scan", false),
    "scan-up": total("scan", [80, 20], 50),
    "cscan-total": classic("c-scan"),
    "cscan-order": served("c-scan", { requests: CLASSIC_REQUESTS, head: 53, up: true }),
  };
  const mine = QUESTIONS.filter((q) => ["deadlock", "address-translation", "disk-scheduling"].includes(q.topicId));

  it("has every computed answer confirmed by the simulation engine", () => {
    expect(loop.results.filter(Boolean)).toHaveLength(8);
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
