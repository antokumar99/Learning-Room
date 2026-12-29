import { questionSchema, type Question } from "@/types/question";
import { arrayAfterPass, finalFrame, simulate, values, type AlgorithmId } from "./algorithms";
import { randomArray, seededRandom } from "../array-input";

const same = (a: readonly number[], b: readonly number[]) => a.every((v, i) => v === b[i]);

/** Build a tracing question whose answer comes from the simulation engine. Same seed, same question. */
export function generateTraceQuestion(algorithm: AlgorithmId, seed: number): Question {
  const random = seededRandom(seed);
  for (;;) {
    const input = randomArray(5, random, 1, 30);
    if (new Set(input).size !== input.length) continue;
    const frames = simulate(algorithm, input);
    const last = finalFrame(frames).pass;
    const pass = 1 + Math.floor(random() * Math.min(3, last));
    const correct = arrayAfterPass(frames, pass);
    const sorted = values(finalFrame(frames));
    // Skip questions that could be answered without tracing anything.
    if (same(correct, input) || same(correct, sorted)) continue;

    const isMerge = algorithm === "merge";
    const unit = isMerge ? "merge" : "pass";
    const count = pass === 1 ? `one ${unit}` : `${pass} ${unit}${isMerge ? "s" : "es"}`;
    const steps = Array.from({ length: pass }, (_, i) => `After ${unit} ${i + 1}: [${arrayAfterPass(frames, i + 1).join(", ")}].`);
    const nudge = {
      bubble: "Compare each neighbouring pair from left to right, and swap when the left value is greater.",
      selection: "Each pass swaps the smallest unsorted value into the next index.",
      insertion: "Pass 1 inserts the value at index 1 into the part before it.",
      merge: "Split at mid = floor((lo + hi) / 2), and finish the left half before the right.",
    }[algorithm];

    return questionSchema.parse({
      id: `generated-${algorithm}-${seed}`,
      topicId: "sorting",
      variantId: algorithm,
      type: "sequence",
      difficulty: pass === 1 ? "medium" : "hard",
      text: `Write the array [${input.join(", ")}] after ${count} of ${algorithm} sort.`,
      correct,
      hints: pass === 1 ? [nudge] : [nudge, steps[0]],
      explanation: steps.join(" "),
      mistakes: [
        { answer: sorted, why: `That is the fully sorted array. Stop after ${count}.` },
        { answer: input, why: "That is the starting array. At least one value moves." },
      ],
      source: "generated",
      status: "verified",
    });
  }
}
