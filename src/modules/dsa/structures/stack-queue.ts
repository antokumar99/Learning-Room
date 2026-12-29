import type { Step } from "@/engine/simulation/types";
import { MAX_ABS } from "../array-input";
import { FieldError, defineSimulator, listText, pickInt, type NodeState, type Scene } from "../../simulator";

export const STACK_CAPACITY = 6;
export const QUEUE_CAPACITY = 5;
const MAX_OPERATIONS = 16;

/** A number to put in, or null to take one out. */
export type Operation = number | null;

export interface LineFrame extends Step {
  slots: readonly (number | null)[];
  /** Index of the oldest value. Always 0 for a stack. */
  front: number;
  count: number;
  touched: number | null;
  state: NodeState;
  removed: readonly number[];
  refused: number;
}

export function runStack(operations: readonly Operation[]): LineFrame[] {
  const slots: (number | null)[] = Array(STACK_CAPACITY).fill(null);
  let top = 0;
  let refused = 0;
  const removed: number[] = [];
  const frames: LineFrame[] = [];
  const add = (line: number, description: string, extra: Partial<LineFrame> = {}) =>
    frames.push({ touched: null, state: "idle", ...extra, line, description, slots: [...slots], front: 0, count: top, removed: [...removed], refused });

  add(0, "The stack is empty. New values go on top, and values leave from the top.");
  operations.forEach((op, i) => {
    const step = `Operation ${i + 1} of ${operations.length}`;
    if (op !== null) {
      if (top === STACK_CAPACITY) {
        refused++;
        return add(1, `${step}: push ${op}. The stack is full, so this is refused. That is called overflow.`);
      }
      slots[top] = op;
      top++;
      return add(2, `${step}: push ${op}. It is now on top.`, { touched: top - 1, state: "new" });
    }
    if (top === 0) {
      refused++;
      return add(4, `${step}: pop. The stack is empty, so there is nothing to return. That is called underflow.`);
    }
    const value = slots[top - 1]!;
    const bottom = slots[0]!;
    add(3, `${step}: pop.`, {
      ...(value === bottom ? {} : { prediction: { prompt: "Which value comes out?", options: [String(bottom), String(value)], answer: 1 } }),
      touched: top - 1,
      state: "active",
    });
    top--;
    slots[top] = null;
    removed.push(value);
    add(5, `${value} was on top, so it comes out.`);
  });
  if (operations.length > 0) add(5, `All done. ${top === 0 ? "The stack is empty." : `${slots[top - 1]} is on top.`}`);
  return frames;
}

export function runQueue(operations: readonly Operation[]): LineFrame[] {
  const slots: (number | null)[] = Array(QUEUE_CAPACITY).fill(null);
  let front = 0;
  let count = 0;
  let refused = 0;
  const removed: number[] = [];
  const frames: LineFrame[] = [];
  const add = (line: number, description: string, extra: Partial<LineFrame> = {}) =>
    frames.push({ touched: null, state: "idle", ...extra, line, description, slots: [...slots], front, count, removed: [...removed], refused });

  add(0, "The queue is empty. Values join at the back and leave from the front.");
  operations.forEach((op, i) => {
    const step = `Operation ${i + 1} of ${operations.length}`;
    if (op !== null) {
      if (count === QUEUE_CAPACITY) {
        refused++;
        return add(1, `${step}: enqueue ${op}. All ${QUEUE_CAPACITY} places are taken, so this is refused.`);
      }
      const at = (front + count) % QUEUE_CAPACITY;
      slots[at] = op;
      const wrapped = front + count >= QUEUE_CAPACITY;
      count++;
      return add(2, `${step}: enqueue ${op}. It goes at (${front} + ${count - 1}) mod ${QUEUE_CAPACITY} = ${at}.${wrapped ? " The queue has wrapped around to reuse a free place." : ""}`, { touched: at, state: "new" });
    }
    if (count === 0) {
      refused++;
      return add(4, `${step}: dequeue. The queue is empty, so there is nothing to return.`);
    }
    const value = slots[front]!;
    const back = slots[(front + count - 1) % QUEUE_CAPACITY]!;
    add(3, `${step}: dequeue.`, {
      ...(value === back ? {} : { prediction: { prompt: "Which value comes out?", options: [String(value), String(back)], answer: 0 } }),
      touched: front,
      state: "active",
    });
    slots[front] = null;
    front = (front + 1) % QUEUE_CAPACITY;
    count--;
    removed.push(value);
    add(5, `${value} waited longest, so it comes out. The front moves to index ${front}.`);
  });
  if (operations.length > 0) add(6, `All done. ${count === 0 ? "The queue is empty." : `${slots[front]} is at the front.`}`);
  return frames;
}

function readOperations(put: string, take: string) {
  return (values: readonly string[]): Operation[] => {
    const text = (values[0] ?? "").trim().toLowerCase();
    if (text === "") return [];
    const parts = text.split(/\s*,\s*/);
    if (parts.length > MAX_OPERATIONS) throw new FieldError(0, `That is ${parts.length} operations. Use at most ${MAX_OPERATIONS}.`);
    return parts.map((part) => {
      if (part === take) return null;
      const match = new RegExp(`^${put}\\s+([+-]?\\d+)$`).exec(part);
      const value = Number(match?.[1]);
      if (!match || Math.abs(value) > MAX_ABS) {
        throw new FieldError(0, `"${part.slice(0, 20)}" was not understood. Write ${put} and a number from -${MAX_ABS} to ${MAX_ABS}, or ${take}.`);
      }
      return value === 0 ? 0 : value;
    });
  };
}

const randomOperations = (put: string, take: string) => (random: () => number) => {
  const parts: string[] = [];
  let count = 0;
  for (let i = 0; i < 9; i++) {
    const add = count === 0 || (count < QUEUE_CAPACITY && random() < 0.6);
    parts.push(add ? `${put} ${pickInt(random, 1, 60)}` : take);
    count += add ? 1 : -1;
  }
  return [parts.join(", ")];
};

function drawStack(f: LineFrame): Scene {
  return {
    width: 360,
    height: 330,
    edges: [],
    nodes: f.slots.map((v, i) => ({
      key: String(i),
      x: 130,
      y: 290 - i * 50,
      label: v === null ? "" : String(v),
      state: f.touched === i ? f.state : v === null ? "out" : "idle",
      shape: "box" as const,
    })),
    texts: [
      ...(f.count > 0 ? [{ key: "top", x: 200, y: 295 - (f.count - 1) * 50, text: "← top" }] : []),
      { key: "out", x: 260, y: 40, text: `Popped: ${f.removed.length > 4 ? "… " : ""}${listText(f.removed.slice(-4))}` },
    ],
  };
}

function drawQueue(f: LineFrame): Scene {
  const back = (f.front + f.count - 1) % QUEUE_CAPACITY;
  return {
    width: 400,
    height: 190,
    edges: [],
    nodes: f.slots.map((v, i) => ({
      key: String(i),
      x: 72 + i * 64,
      y: 80,
      label: v === null ? "" : String(v),
      state: f.touched === i ? f.state : v === null ? "out" : "idle",
      shape: "box" as const,
      below: String(i),
      ...(f.count > 0 && (i === f.front || i === back) ? { tags: [i === f.front ? "front" : "", i === back ? "back" : ""].filter(Boolean) } : {}),
    })),
    texts: [{ key: "out", x: 200, y: 170, text: `Taken out: ${f.removed.length > 6 ? "… " : ""}${listText(f.removed.slice(-6))}` }],
  };
}

const contents = (f: LineFrame) => Array.from({ length: f.count }, (_, i) => f.slots[(f.front + i) % f.slots.length]!);
const counts = (f: LineFrame) => [["Values inside", f.count], ["Taken out", f.removed.length], ["Refused", f.refused]] as const;
const LEGEND = [
  { state: "new", text: "Just added" },
  { state: "active", text: "About to come out" },
  { state: "out", text: "Free place" },
] as const;

export const LINE_SIMULATORS = {
  stack: defineSimulator({
    pseudocode: ["push(x):", "  if top == capacity: overflow", "  a[top] = x, top = top + 1", "pop():", "  if top == 0: underflow", "  top = top - 1, return a[top]"],
    fields: [{ label: "Operations", help: `Such as push 5, push 8, pop. Up to ${MAX_OPERATIONS}. The stack has room for ${STACK_CAPACITY} values.` }],
    presets: [
      { label: "Push and pop", values: ["push 5, push 8, push 2, pop, push 9, pop, pop"] },
      { label: "Pop when empty", values: ["push 4, pop, pop"] },
      { label: "Too many values", values: ["push 1, push 2, push 3, push 4, push 5, push 6, push 7"] },
    ],
    random: randomOperations("push", "pop"),
    legend: LEGEND,
    read: readOperations("push", "pop"),
    simulate: runStack,
    draw: drawStack,
    describe: (f) => `Stack from bottom to top: ${listText(contents(f))}. Popped so far: ${listText(f.removed)}.`,
    counts,
  }),
  queue: defineSimulator({
    pseudocode: [
      "enqueue(x):",
      "  if count == capacity: full",
      "  a[(front+count) mod capacity] = x, count = count + 1",
      "dequeue():",
      "  if count == 0: empty",
      "  x = a[front], front = (front+1) mod capacity",
      "  count = count - 1, return x",
    ],
    fields: [{ label: "Operations", help: `Such as enqueue 5, enqueue 8, dequeue. Up to ${MAX_OPERATIONS}. The queue has room for ${QUEUE_CAPACITY} values.` }],
    presets: [
      { label: "Join and leave", values: ["enqueue 5, enqueue 8, enqueue 2, dequeue, enqueue 9, dequeue"] },
      { label: "Wrap around", values: ["enqueue 1, enqueue 2, enqueue 3, enqueue 4, dequeue, dequeue, enqueue 5, enqueue 6, enqueue 7"] },
      { label: "Too many values", values: ["enqueue 1, enqueue 2, enqueue 3, enqueue 4, enqueue 5, enqueue 6"] },
    ],
    random: randomOperations("enqueue", "dequeue"),
    legend: LEGEND,
    read: readOperations("enqueue", "dequeue"),
    simulate: runQueue,
    draw: drawQueue,
    describe: (f) => `Queue from front to back: ${listText(contents(f))}. Taken out so far: ${listText(f.removed)}.`,
    counts,
  }),
};
