import type { Lesson, Subject } from "@/types/lesson";
import { SEARCHING_LESSON } from "./dsa/searching";
import { SORTING_LESSON } from "./dsa/sorting";

export const SUBJECTS: readonly Subject[] = [
  {
    id: "dsa",
    title: "Data Structures and Algorithms",
    description: "How data is arranged, and the steps that work on it.",
    topics: [
      { id: "sorting", title: SORTING_LESSON.title, description: SORTING_LESSON.description, available: true },
      { id: "searching", title: SEARCHING_LESSON.title, description: SEARCHING_LESSON.description, available: true },
      { id: "arrays", title: "Arrays", description: "Indexing, inserting and removing.", available: false },
      { id: "stack-queue", title: "Stack and queue", description: "Last in first out, and first in first out.", available: false },
      { id: "linked-list", title: "Linked lists", description: "Nodes joined by pointers.", available: false },
      { id: "trees", title: "Binary search trees", description: "Ordered data in a branching shape.", available: false },
      { id: "graphs", title: "Graph traversal", description: "Breadth-first and depth-first search.", available: false },
    ],
  },
];

/** In the order students are guided through them. */
export const LESSONS: readonly Lesson[] = [SORTING_LESSON, SEARCHING_LESSON];

export const findSubject = (id: string) => SUBJECTS.find((s) => s.id === id);
export const findLesson = (subjectId: string, topicId: string) =>
  LESSONS.find((l) => l.subjectId === subjectId && l.topicId === topicId);
