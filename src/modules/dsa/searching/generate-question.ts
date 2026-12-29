import { questionSchema, type Question } from "@/types/question";
import { randomArray, seededRandom } from "../array-input";
import { lastFrame, middles, simulateSearch, type SearchId } from "./algorithms";

const same = (a: readonly number[], b: readonly number[]) => a.length === b.length && a.every((v, i) => v === b[i]);

/** Build a question whose answer comes from the simulation engine. Same seed, same question. */
export function generateSearchQuestion(id: SearchId, seed: number): Question {
  const random = seededRandom(seed);
  for (;;) {
    const length = 7 + Math.floor(random() * 4);
    const drawn = [...new Set(randomArray(length, random, 1, 60))];
    if (drawn.length !== length) continue;
    const values = id === "linear" ? drawn : drawn.sort((a, b) => a - b);
    const present = random() < 0.7;
    const target = present ? values[Math.floor(random() * length)]! : 1 + Math.floor(random() * 60);
    if (!present && values.includes(target)) continue;

    const frames = simulateSearch(id, values, target);
    const { result, checks } = lastFrame(frames);
    const common = {
      id: `generated-${id}-${seed}`,
      topicId: "searching",
      variantId: id,
      source: "generated",
      status: "verified",
    };
    const list = `[${values.join(", ")}]`;

    if (id === "linear") {
      if (checks < 2) continue;
      return questionSchema.parse({
        ...common,
        type: "numeric",
        difficulty: "easy",
        text: `How many values does linear search check when it looks for ${target} in ${list}?`,
        correct: checks,
        hints: ["Start at index 0 and count every value it compares, including the last one."],
        explanation:
          result === -1
            ? `${target} is not in the array, so all ${checks} values are checked.`
            : `${target} is at index ${result}. Indices 0 to ${result} are checked, which is ${checks} values.`,
        mistakes: [
          { answer: checks - 1, why: result === -1 ? "Every value has to be checked before it can answer -1." : "That is the index. Counting starts at 1, but indices start at 0." },
        ],
      });
    }

    const correct = middles(frames);
    if (correct.length < 2) continue;
    const asValues = correct.map((i) => values[i]!);
    const roundedUp = probesRoundingUp(values, target, id === "lower");
    const mistakes = [
      { answer: asValues, why: "Those are the values. The question asks for their indices." },
      { answer: roundedUp, why: "It looks as if you rounded the middle up. floor rounds down." },
    ].filter((m, i, all) => !same(m.answer, correct) && all.findIndex((o) => same(o.answer, m.answer)) === i);
    const steps = frames.filter((f) => f.op === "narrow" || (f.op === "done" && f.result === result)).map((f) => f.description);
    return questionSchema.parse({
      ...common,
      type: "sequence",
      asks: "steps",
      difficulty: correct.length > 3 || id === "lower" ? "hard" : "medium",
      text: `${id === "lower" ? "Lower bound" : "Binary search"} looks for ${target} in ${list}. Which indices does mid take, in order?`,
      correct,
      hints: [
        "mid = floor((lo + hi) / 2). Work it out again after every move.",
        `${id === "lower" ? `lo starts at 0 and hi at ${length}` : `lo starts at 0 and hi at ${length - 1}`}, so the first mid is ${correct[0]}.`,
      ],
      explanation: `mid takes ${correct.join(", ")}. ${steps.join(" ")}`,
      mistakes,
    });
  }
}

/** The indices a student gets by rounding the middle up. Capped, because that version may never end. */
function probesRoundingUp(values: readonly number[], target: number, isLower: boolean): number[] {
  let lo = 0;
  let hi = isLower ? values.length : values.length - 1;
  const probes: number[] = [];
  while ((isLower ? lo < hi : lo <= hi) && probes.length < values.length) {
    const mid = Math.ceil((lo + hi) / 2);
    const value = values[mid];
    probes.push(mid);
    if (!isLower && value === target) break;
    if (value !== undefined && value < target) lo = mid + 1;
    else hi = isLower ? mid : mid - 1;
  }
  return probes;
}
