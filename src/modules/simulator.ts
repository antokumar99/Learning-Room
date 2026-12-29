import type { Step } from "@/engine/simulation/types";
import { MAX_ABS, parseArray } from "./dsa/array-input";

/** How a node looks. Every state also differs in outline or fill, and the step text names it. */
export type NodeState = "idle" | "active" | "done" | "new" | "out";

export interface SceneNode {
  /** Stable across steps, so a node that moves slides to its new place. */
  key: string;
  x: number;
  y: number;
  label: string;
  state: NodeState;
  shape: "box" | "circle";
  /** For boxes only. The usual size if left out. */
  width?: number;
  /** Pointer names shown above the node, such as "head". */
  tags?: readonly string[];
  /** Small text below, such as an index. */
  below?: string;
}

export interface SceneEdge {
  key: string;
  from: readonly [number, number];
  to: readonly [number, number];
  state: "idle" | "active" | "done" | "out";
  arrow: boolean;
  /** How far the middle is pulled up, to go around a node. */
  bend?: number;
}

export interface Scene {
  width: number;
  height: number;
  nodes: readonly SceneNode[];
  edges: readonly SceneEdge[];
  texts: readonly { key: string; x: number; y: number; text: string }[];
}

/** One step with its drawing. The simulator page needs nothing else. */
export interface DrawnStep extends Step {
  scene: Scene;
  /** The whole picture in words. */
  alt: string;
  counts: readonly (readonly [name: string, value: number])[];
}

export interface Field {
  label: string;
  help: string;
}

/** Thrown while reading a form, and shown under the field it belongs to. */
export class FieldError extends Error {
  constructor(
    readonly field: number,
    message: string,
  ) {
    super(message);
  }
}

export interface Simulator {
  pseudocode: readonly string[];
  fields: readonly Field[];
  /** One text for each field. The first preset is what the student sees first. */
  presets: readonly { label: string; values: readonly string[] }[];
  random: (random: () => number) => string[];
  legend: readonly { state: NodeState; text: string }[];
  /** Read the form and run it, or throw a FieldError. */
  run: (values: readonly string[]) => DrawnStep[];
}

interface Definition<I, F extends Step> extends Omit<Simulator, "run"> {
  read: (values: readonly string[]) => I;
  simulate: (input: I) => F[];
  draw: (frame: F) => Scene;
  describe: (frame: F) => string;
  counts: (frame: F) => DrawnStep["counts"];
}

/** Join the logic of a topic to its drawing. */
export function defineSimulator<I, F extends Step>({ read, simulate, draw, describe, counts, ...rest }: Definition<I, F>): Simulator {
  return {
    ...rest,
    run: (values) =>
      simulate(read(values)).map((f) => ({
        description: f.description,
        line: f.line,
        ...(f.prediction ? { prediction: f.prediction } : {}),
        scene: draw(f),
        alt: describe(f),
        counts: counts(f),
      })),
  };
}

export function readList(values: readonly string[], field: number, max: number): number[] {
  const parsed = parseArray(values[field] ?? "", max);
  if (!parsed.ok) throw new FieldError(field, parsed.error);
  return parsed.values;
}

export function readNumber(values: readonly string[], field: number, min = -MAX_ABS, max = MAX_ABS): number {
  const text = (values[field] ?? "").trim();
  const value = Number(text);
  if (!/^[+-]?\d+$/.test(text) || value < min || value > max) throw new FieldError(field, `Enter one whole number from ${min} to ${max}.`);
  return value === 0 ? 0 : value;
}

export const pickInt = (random: () => number, min: number, max: number) => min + Math.floor(random() * (max - min + 1));

export function distinct(random: () => number, count: number, min = 1, max = 60): number[] {
  const values = new Set<number>();
  while (values.size < count) values.add(pickInt(random, min, max));
  return [...values];
}

export const listText = (values: readonly (number | string)[]) => (values.length === 0 ? "none" : values.join(", "));
