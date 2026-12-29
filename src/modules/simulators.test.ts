import { describe, expect, it } from "vitest";
import { LESSONS } from "@/content/catalogue";
import { QUESTIONS, findQuestion } from "@/content/lookup";
import { correctAnswerText, evaluate } from "@/engine/evaluation/evaluate";
import { factsOf } from "@/lib/lesson-facts";
import { seededRandom } from "./dsa/array-input";
import { generateQuestion } from "./generators";
import { FieldError } from "./simulator";
import { SIMULATORS, SIMULATOR_IDS } from "./simulators";

/** Rules that hold for every topic, whatever the subject. */
const r = seededRandom(23);

describe.each(SIMULATOR_IDS)("%s simulator", (id) => {
  const s = SIMULATORS[id];
  const runs = [...s.presets.map((p) => p.values), ...Array.from({ length: 40 }, () => s.random(r))].map((v) => s.run(v));

  it("draws every step inside the picture, with a line, a description and a fair prediction", () => {
    const problems = new Set<string>();
    const check = (ok: boolean, problem: string) => {
      if (!ok) problems.add(problem);
    };
    const unique = (keys: readonly string[]) => new Set(keys).size === keys.length;
    const states = new Set<string>(["idle", ...s.legend.map((l) => l.state)]);
    for (const { line, description, alt, scene, prediction } of runs.flat()) {
      check(s.pseudocode[line] !== undefined, `line ${line} does not exist`);
      check(!/undefined|null null|NaN|Infinity/.test(description), description);
      check(!/undefined|NaN|Infinity/.test(alt), alt);
      for (const list of [scene.nodes, scene.edges, scene.texts]) check(unique(list.map((x) => x.key)), "a key is used twice");
      for (const n of scene.nodes) {
        const half = (n.width ?? 46) / 2;
        check(n.x - half >= 0 && n.x + half <= scene.width && n.y >= 24 && n.y <= scene.height - 24, `${n.key} is outside the picture`);
        check(states.has(n.state), `${n.state} is missing from the key`);
      }
      if (prediction) check(unique(prediction.options) && prediction.options[prediction.answer] !== undefined, `${prediction.prompt} ${prediction.options}`);
    }
    expect([...problems]).toEqual([]);
  });

  it("explains input it cannot use", () => {
    for (let field = 0; field < s.fields.length; field++) {
      const bad = s.presets[0]!.values.map((v, i) => (i === field ? "7 @" : v));
      expect(() => s.run(bad)).toThrow(FieldError);
    }
  });

  it("generates solvable, reproducible questions", () => {
    for (let seed = 0; seed < 150; seed++) {
      const q = generateQuestion(id, seed);
      expect(q).toEqual(generateQuestion(id, seed));
      expect(evaluate(q, correctAnswerText(q)).status).toBe("correct");
      for (const m of q.mistakes) expect(evaluate(q, String(m.answer))).toEqual({ status: "incorrect", feedback: m.why });
    }
  });
});

describe("all lessons", () => {
  it("gives every lesson part its own name", () => {
    const titles = LESSONS.flatMap((l) => l.variants.map((v) => v.title));
    expect(new Set(titles).size).toBe(titles.length);
  });

  it("can rebuild a generated question from its id", () => {
    const ids = LESSONS.flatMap((l) => l.variants.map((v) => v.id));
    expect(new Set(ids).size).toBe(ids.length);
    for (const l of LESSONS) for (const v of l.variants) expect(findQuestion(`generated-${v.id}-5`)).toMatchObject({ topicId: l.topicId, variantId: v.id });
    expect(findQuestion("generated-nothing-5")).toBeUndefined();
  });

  it("have questions with unique ids, and facts that line up within a topic", () => {
    expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(QUESTIONS.length);
    expect(new Set(LESSONS.map((l) => l.topicId)).size).toBe(LESSONS.length);
    for (const l of LESSONS) {
      const labels = l.variants.map((v) => factsOf(v).map(([label]) => label).join());
      expect(labels[0]).not.toBe("");
      expect(new Set(labels).size, l.title).toBe(1);
      for (const v of l.variants) expect(QUESTIONS.filter((q) => q.topicId === l.topicId && q.variantId === v.id).length).toBeGreaterThanOrEqual(4);
    }
  });
});
