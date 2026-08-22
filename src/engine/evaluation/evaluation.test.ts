import { describe, expect, it } from "vitest";
import { SORTING_QUESTIONS } from "@/content/dsa/sorting-questions";
import { ALGORITHM_IDS, arrayAfterPass, finalFrame, simulate } from "@/modules/dsa/sorting/algorithms";
import { generateTraceQuestion } from "@/modules/dsa/sorting/generate-question";
import type { Question } from "@/types/question";
import { correctAnswerText, evaluate } from "./evaluate";

const byId = (id: string): Question => {
  const q = SORTING_QUESTIONS.find((x) => x.id === id);
  if (!q) throw new Error(`No question ${id}`);
  return q;
};
const status = (id: string, raw: string) => evaluate(byId(id), raw).status;
const rawAnswer = (q: Question) => (q.type === "mcq" ? q.correct : correctAnswerText(q).replace(/^(True|False)$/, (s) => s.toLowerCase()));

describe("evaluate", () => {
  it("marks each question type", () => {
    expect(status("bubble-first-pass", "b")).toBe("correct");
    expect(status("bubble-first-pass", "a")).toBe("incorrect");
    expect(status("bubble-first-pass", "z")).toBe("invalid");
    expect(status("bubble-early-exit", "true")).toBe("correct");
    expect(status("bubble-early-exit", "false")).toBe("incorrect");
    expect(status("bubble-early-exit", "yes")).toBe("invalid");
    expect(status("bubble-sorted-comparisons", " 5.0 ")).toBe("correct");
    expect(status("bubble-sorted-comparisons", "-5")).toBe("incorrect");
    for (const bad of ["five", "5 6", "1e1", "0x5", "Infinity"]) expect(status("bubble-sorted-comparisons", bad)).toBe("invalid");
    for (const good of ["Divide and Conquer", "divide-and-conquer", "divide & conquer."]) expect(status("merge-technique", good)).toBe("correct");
    expect(status("merge-technique", "greedy")).toBe("incorrect");
    expect(status("merge-technique", "???")).toBe("invalid");
    for (const good of ["2, 5, 1, 6", "[2,5,1,6]", "2 5 1 6"]) expect(status("bubble-trace", good)).toBe("correct");
    expect(status("bubble-trace", "2,5,,6")).toBe("invalid");
  });

  it("respects numeric tolerance at the boundary", () => {
    const q = { ...byId("bubble-swaps"), type: "numeric", correct: 3, tolerance: 0.5 } as Question;
    expect(evaluate(q, "3.5").status).toBe("correct");
    expect(evaluate(q, "3.51").status).toBe("incorrect");
  });

  it("explains sequence mistakes", () => {
    const say = (raw: string) => evaluate(byId("bubble-trace"), raw).feedback;
    expect(say("2, 5, 1")).toContain("3 values");
    expect(say("2, 5, 1, 7")).toContain("same values");
    expect(say("1, 2, 5, 6")).toContain("fully sorted");
    expect(say("2, 1, 5, 6")).toContain("index 1");
  });

  it("treats empty input as invalid for every question", () => {
    for (const q of SORTING_QUESTIONS) expect(evaluate(q, "  ").status).toBe("invalid");
  });
});

describe("question bank", () => {
  it("has unique ids, and answer keys that agree with their mistakes", () => {
    expect(new Set(SORTING_QUESTIONS.map((q) => q.id)).size).toBe(SORTING_QUESTIONS.length);
    for (const q of SORTING_QUESTIONS) {
      expect(evaluate(q, rawAnswer(q)).status, q.id).toBe("correct");
      for (const m of q.mistakes) {
        const result = evaluate(q, Array.isArray(m.answer) ? m.answer.join(",") : String(m.answer));
        expect(result, `${q.id} ${m.answer}`).toEqual({ status: "incorrect", feedback: m.why });
      }
    }
  });

  it("has every computed answer confirmed by the simulation engine", () => {
    const counters = (id: (typeof ALGORITHM_IDS)[number], a: number[]) => finalFrame(simulate(id, a)).counters;
    const mergeHalves = simulate("merge", [2, 5, 9, 1, 6, 8]);
    const lastMerge = finalFrame(mergeHalves).pass;
    const expected: Record<string, number | number[]> = {
      "bubble-sorted-comparisons": counters("bubble", [1, 2, 3, 4, 5, 6]).comparisons,
      "bubble-trace": arrayAfterPass(simulate("bubble", [6, 2, 5, 1]), 1),
      "bubble-swaps": counters("bubble", [3, 1, 4, 2]).swaps,
      "selection-comparisons": counters("selection", [4, 1, 6, 2, 5, 3]).comparisons,
      "selection-trace": arrayAfterPass(simulate("selection", [7, 3, 9, 1, 5]), 2),
      "insertion-trace": arrayAfterPass(simulate("insertion", [5, 2, 8, 1]), 2),
      "insertion-best-case": counters("insertion", [1, 2, 3, 4, 5, 6, 7]).comparisons,
      "insertion-comparisons": counters("insertion", [3, 1, 4, 2]).comparisons,
      "merge-comparisons": mergeHalves.filter((f) => f.pass === lastMerge && f.op === "compare").length,
      "merge-trace": arrayAfterPass(simulate("merge", [6, 3, 8, 2]), 2),
    };
    const computed = SORTING_QUESTIONS.filter((q) => q.type === "numeric" || q.type === "sequence");
    expect(computed.map((q) => q.id).sort()).toEqual(Object.keys(expected).sort());
    for (const q of computed) if ("correct" in q) expect(q.correct, q.id).toEqual(expected[q.id]);
  });

  it("generates solvable, reproducible questions", () => {
    for (const id of ALGORITHM_IDS) {
      for (let seed = 0; seed < 100; seed++) {
        const q = generateTraceQuestion(id, seed);
        expect(q).toEqual(generateTraceQuestion(id, seed));
        expect(evaluate(q, correctAnswerText(q)).status).toBe("correct");
      }
    }
  });
});
