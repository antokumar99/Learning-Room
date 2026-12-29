/** Lessons are plain data. They name a visualization; they never contain code to run. */
export interface LessonVariant {
  id: string;
  title: string;
  idea: string;
  theory: readonly string[];
  example: { /** An array, or any other input written out. */ input: readonly number[] | string; steps: readonly string[] };
  /** Running costs. A lesson part has either these or `facts`. */
  complexity?: { best: string; average: string; worst: string; memory: string; /** Only for sorting. */ stable?: boolean };
  /** Points to compare where running costs are not the interesting part. Use the same labels throughout a topic. */
  facts?: readonly (readonly [label: string, value: string])[];
  commonMistakes: readonly string[];
  summary: string;
  /** Where to read more in the standard textbooks. */
  references: readonly string[];
}

export interface Lesson {
  topicId: string;
  subjectId: string;
  title: string;
  description: string;
  objectives: readonly string[];
  prerequisites: readonly string[];
  visualization: "sorting" | "searching" | "structure";
  variants: readonly LessonVariant[];
  /** Share of a variant's bank questions that need a correct latest attempt. */
  requiredAccuracy: number;
}

export interface TopicEntry {
  id: string;
  title: string;
  description: string;
  available: boolean;
}

export interface Subject {
  id: string;
  title: string;
  description: string;
  topics: readonly TopicEntry[];
}
