export const MAX_LENGTH = 12;
export const MAX_ABS = 99;

export type ParsedArray = { ok: true; values: number[] } | { ok: false; error: string };

export function parseArray(text: string): ParsedArray {
  const trimmed = text.trim();
  if (trimmed === "") return { ok: true, values: [] };
  const tokens = trimmed.split(/\s*,\s*|\s+/);
  const result: number[] = [];
  for (const token of tokens) {
    if (token === "") return { ok: false, error: "There is an extra comma. Remove it and try again." };
    if (!/^[+-]?\d+$/.test(token)) {
      return { ok: false, error: `"${token.slice(0, 20)}" is not a whole number. Use values like 5, 3, 8.` };
    }
    const value = Number(token);
    if (Math.abs(value) > MAX_ABS) {
      return { ok: false, error: `${token.slice(0, 20)} is out of range. Use values from -${MAX_ABS} to ${MAX_ABS}.` };
    }
    result.push(value === 0 ? 0 : value);
  }
  if (result.length > MAX_LENGTH) {
    return { ok: false, error: `That is ${result.length} values. Use at most ${MAX_LENGTH}.` };
  }
  return { ok: true, values: result };
}

/** Small seeded generator (mulberry32), so generated exercises can be reproduced from their seed. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomArray(length: number, random: () => number, min = 1, max = 50): number[] {
  return Array.from({ length }, () => min + Math.floor(random() * (max - min + 1)));
}

export const PRESETS: readonly { label: string; values: readonly number[] }[] = [
  { label: "Nearly sorted", values: [3, 8, 12, 20, 17, 25, 31] },
  { label: "Reversed", values: [35, 30, 24, 18, 11, 6, 2] },
  { label: "Already sorted", values: [4, 9, 15, 21, 28, 36] },
  { label: "Duplicates", values: [7, 3, 7, 1, 3, 7] },
  { label: "Negatives", values: [4, -7, 12, -3, 0, 9, -10] },
];
