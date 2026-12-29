import type { ArrayPreset } from "../array-input";

export interface SearchPreset extends ArrayPreset {
  target: number;
}

export const SEARCH_PRESETS: readonly SearchPreset[] = [
  { label: "Target is there", values: [3, 8, 12, 17, 23, 31, 40, 52, 60, 71], target: 52 },
  { label: "Target is missing", values: [3, 8, 12, 17, 23, 31, 40, 52, 60, 71], target: 20 },
  { label: "Repeated values", values: [2, 5, 5, 5, 5, 5, 9, 14, 21], target: 5 },
  { label: "Every value is smaller", values: [1, 4, 6, 9, 13, 18, 22], target: 50 },
  { label: "Not sorted", values: [18, 4, 27, 9, 33, 12], target: 33 },
];
