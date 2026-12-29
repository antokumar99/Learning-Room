import { describe, expect, it } from "vitest";
import { SEARCHING_LESSON } from "@/content/dsa/searching";
import { SEARCHING_QUESTIONS } from "@/content/dsa/searching-questions";
import { correctAnswerText, evaluate } from "@/engine/evaluation/evaluate";
import { randomArray, seededRandom } from "../array-input";
import { MAX_LENGTH, PSEUDOCODE, SEARCH_IDS, lastFrame, middles, simulateSearch, type SearchId } from "./algorithms";
import { generateSearchQuestion } from "./generate-question";
import { SEARCH_PRESETS } from "./presets";

const random = seededRandom(7);
const arrays: (readonly number[])[] = [[], [5], [2, 2], [4, 4, 4, 4, 4], ...SEARCH_PRESETS.map((p) => p.values)];
for (let i = 0; i < 80; i++) arrays.push(randomArray(i % (MAX_LENGTH + 1), random, -9, 9));

/** Every array with every target near its values, so matches, gaps and both ends are covered. */
function* cases(id: SearchId) {
  for (const array of arrays) {
    const values = id === "linear" ? array : [...array].sort((a, b) => a - b);
    for (const target of new Set([-100, 100, 0, ...values.flatMap((v) => [v - 1, v, v + 1])])) {
      yield { values, target, frames: simulateSearch(id, values, target) };
    }
  }
}

describe.each(SEARCH_IDS)("%s search", (id) => {
  it("returns a correct index for every case", () => {
    for (const { values, target, frames } of cases(id)) {
      const { result } = lastFrame(frames);
      const note = `${target} in [${values}]`;
      if (id === "binary") expect(result === -1 ? !values.includes(target) : values[result!] === target, note).toBe(true);
      else expect(result, note).toBe(values.indexOf(target));
    }
  });

  it("never rules out the answer", () => {
    for (const { values, target, frames } of cases(id)) {
      if (!values.includes(target)) continue;
      for (const f of frames) {
        const open = values.map((_, i) => i).filter((i) => f.open && i >= f.open[0] && i <= f.open[1]);
        if (id === "binary") expect(open.some((i) => values[i] === target)).toBe(true);
        else expect(open).toContain(values.indexOf(target));
      }
    }
  });

  it("asks predictions that agree with the next step, and counts every check", () => {
    for (const { frames } of cases(id)) {
      frames.forEach((f, i) => {
        expect(PSEUDOCODE[id][f.line]).toBeDefined();
        expect(Boolean(f.prediction)).toBe(f.op === "compare");
        if (!f.prediction) return;
        const chosen = f.prediction.options[f.prediction.answer]!;
        const next = frames[i + 1]!;
        if (next.op === "done") expect(chosen).toContain(String(next.result));
        else if (chosen.startsWith("lo")) expect(chosen).toBe(`lo moves to ${next.pointers.lo}`);
        else if (chosen.startsWith("hi")) expect(chosen).toBe(`hi moves to ${next.pointers.hi}`);
        else if (chosen.includes("right")) expect(next.pointers.lo).toBeGreaterThan(f.pointers.lo!);
        else if (chosen.includes("left")) expect(next.pointers.hi).toBeLessThan(f.pointers.hi!);
      });
      expect(lastFrame(frames).checks).toBe(frames.filter((f) => f.op === "compare").length);
    }
  });

  it("generates solvable, reproducible questions", () => {
    for (let seed = 0; seed < 200; seed++) {
      const q = generateSearchQuestion(id, seed);
      expect(q).toEqual(generateSearchQuestion(id, seed));
      expect(evaluate(q, correctAnswerText(q)).status).toBe("correct");
      for (const m of q.mistakes) expect(evaluate(q, String(m.answer))).toEqual({ status: "incorrect", feedback: m.why });
    }
  });
});

describe("known behaviour", () => {
  it("refuses to run a halving search on unsorted values", () => {
    expect(() => simulateSearch("binary", [2, 1], 1)).toThrow();
    expect(() => simulateSearch("lower", [2, 1], 1)).toThrow();
  });

  it("matches the worked examples in the lesson", () => {
    const run = (id: SearchId, target: number) => {
      const { input } = SEARCHING_LESSON.variants.find((v) => v.id === id)!.example;
      if (typeof input === "string") throw new Error("expected an array");
      const frames = simulateSearch(id, input, target);
      return [middles(frames), lastFrame(frames).result, lastFrame(frames).checks];
    };
    expect(run("linear", 27)).toEqual([[], 2, 3]);
    expect(run("binary", 23)).toEqual([[3, 5, 4], 4, 3]);
    expect(run("lower", 5).slice(0, 2)).toEqual([[2, 1, 0], 1]);
  });
});

describe("question bank", () => {
  const worst = (id: SearchId, n: number) => {
    const values = Array.from({ length: n }, (_, i) => i * 2);
    return Math.max(...Array.from({ length: 2 * n + 1 }, (_, t) => lastFrame(simulateSearch(id, values, t - 1)).checks));
  };
  const endsAt = (target: number) => lastFrame(simulateSearch("lower", [2, 5, 5, 5, 6, 9], target)).result!;

  it("has every computed answer confirmed by the simulation engine", () => {
    const expected: Record<string, number | number[]> = {
      "linear-count": lastFrame(simulateSearch("linear", [4, 9, 7, 1, 7], 7)).checks,
      "linear-worst": worst("linear", 20),
      "binary-mid": middles(simulateSearch("binary", Array.from({ length: 14 }, (_, i) => i), 4))[0]!, // (0 + 13) / 2, as in (4 + 9) / 2
      "binary-trace": middles(simulateSearch("binary", [3, 8, 12, 17, 23, 31, 40, 52], 31)),
      "binary-worst": worst("binary", 100),
      "lower-trace": middles(simulateSearch("lower", [2, 5, 5, 5, 9, 12], 5)),
      "lower-count": endsAt(6) - endsAt(5),
    };
    const computed = SEARCHING_QUESTIONS.filter((q) => q.type === "numeric" || q.type === "sequence");
    expect(computed.map((q) => q.id).sort()).toEqual(Object.keys(expected).sort());
    for (const q of computed) if ("correct" in q) expect(q.correct, q.id).toEqual(expected[q.id]);
  });

  it("explains step lists that are too short, too long or wrong", () => {
    const q = SEARCHING_QUESTIONS.find((x) => x.id === "lower-trace")!;
    const say = (raw: string) => evaluate(q, raw).feedback;
    expect(say("3, 1")).toContain("has not stopped yet");
    expect(say("3, 1, 0, 1")).toContain("too long");
    expect(say("3, 2, 1")).toContain("number 2");
  });
});
