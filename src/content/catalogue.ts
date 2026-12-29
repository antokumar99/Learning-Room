import type { Lesson, Subject } from "@/types/lesson";
import { ARRAYS_LESSON } from "./dsa/arrays";
import { GRAPHS_LESSON } from "./dsa/graphs";
import { LINKED_LIST_LESSON } from "./dsa/linked-list";
import { SEARCHING_LESSON } from "./dsa/searching";
import { SORTING_LESSON } from "./dsa/sorting";
import { STACK_QUEUE_LESSON } from "./dsa/stack-queue";
import { TREES_LESSON } from "./dsa/trees";
import { PAGING_LESSON } from "./os/paging";
import { SCHEDULING_LESSON } from "./os/scheduling";

/** In the order students are guided through them. */
export const LESSONS: readonly Lesson[] = [
  ARRAYS_LESSON,
  SEARCHING_LESSON,
  SORTING_LESSON,
  STACK_QUEUE_LESSON,
  LINKED_LIST_LESSON,
  TREES_LESSON,
  GRAPHS_LESSON,
  SCHEDULING_LESSON,
  PAGING_LESSON,
];

const ready = (subjectId: string) =>
  LESSONS.filter((l) => l.subjectId === subjectId).map((l) => ({ id: l.topicId, title: l.title, description: l.description, available: true }));

export const SUBJECTS: readonly Subject[] = [
  {
    id: "dsa",
    title: "Data Structures and Algorithms",
    description: "How data is arranged, and the steps that work on it.",
    topics: ready("dsa"),
  },
  {
    id: "os",
    title: "Operating Systems",
    description: "How one computer shares its processor and memory between many programs.",
    topics: [
      ...ready("os"),
      { id: "deadlock", title: "Deadlock", description: "Processes that wait for each other forever.", available: false },
      { id: "paging", title: "Paging and address translation", description: "From virtual addresses to places in memory.", available: false },
      { id: "disk-scheduling", title: "Disk scheduling", description: "The order in which disk requests are served.", available: false },
    ],
  },
];

export const findSubject = (id: string) => SUBJECTS.find((s) => s.id === id);
export const findLesson = (subjectId: string, topicId: string) =>
  LESSONS.find((l) => l.subjectId === subjectId && l.topicId === topicId);
