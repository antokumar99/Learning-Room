/** Lessons are plain data. They name a visualization; they never contain code to run. */
export interface LessonVariant {
  id: string;
  title: string;
  idea: string;
  theory: readonly string[];
  example: { input: readonly number[]; steps: readonly string[] };
  complexity: { best: string; average: string; worst: string; memory: string; stable: boolean };
  commonMistakes: readonly string[];
  summary: string;
}

export interface Lesson {
  topicId: string;
  subjectId: string;
  title: string;
  description: string;
  objectives: readonly string[];
  prerequisites: readonly string[];
  visualization: "sorting";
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
