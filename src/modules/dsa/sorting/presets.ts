import type { ArrayPreset } from "../array-input";

export const PRESETS: readonly ArrayPreset[] = [
  { label: "Nearly sorted", values: [3, 8, 12, 20, 17, 25, 31] },
  { label: "Reversed", values: [35, 30, 24, 18, 11, 6, 2] },
  { label: "Already sorted", values: [4, 9, 15, 21, 28, 36] },
  { label: "Duplicates", values: [7, 3, 7, 1, 3, 7] },
  { label: "Negatives", values: [4, -7, 12, -3, 0, 9, -10] },
];
