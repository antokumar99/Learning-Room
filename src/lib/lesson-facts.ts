import type { LessonVariant } from "@/types/lesson";

/** What sets a lesson part apart from its neighbours, as labels and values. */
export function factsOf({ complexity: c, facts }: LessonVariant): readonly (readonly [label: string, value: string])[] {
  if (!c) return facts ?? [];
  return [
    ["Best case", c.best],
    ["Average case", c.average],
    ["Worst case", c.worst],
    ["Extra memory", c.memory],
    ...(c.stable === undefined ? [] : [["Stable", c.stable ? "Yes" : "No"] as const]),
  ];
}
