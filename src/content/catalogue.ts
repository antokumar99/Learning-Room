import type { Lesson, Subject } from "@/types/lesson";
import { INDEXING_LESSON } from "./db/indexing";
import { JOINS_LESSON } from "./db/joins";
import { ARRAYS_LESSON } from "./dsa/arrays";
import { GRAPHS_LESSON } from "./dsa/graphs";
import { LINKED_LIST_LESSON } from "./dsa/linked-list";
import { SEARCHING_LESSON } from "./dsa/searching";
import { SORTING_LESSON } from "./dsa/sorting";
import { STACK_QUEUE_LESSON } from "./dsa/stack-queue";
import { TREES_LESSON } from "./dsa/trees";
import { DEADLOCK_LESSON } from "./os/deadlock";
import { DISK_LESSON } from "./os/disk";
import { PAGING_LESSON } from "./os/paging";
import { SCHEDULING_LESSON } from "./os/scheduling";
import { TRANSLATION_LESSON } from "./os/translation";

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
  DEADLOCK_LESSON,
  TRANSLATION_LESSON,
  PAGING_LESSON,
  DISK_LESSON,
  INDEXING_LESSON,
  JOINS_LESSON,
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
    topics: ready("os"),
  },
  {
    id: "db",
    title: "Database Systems",
    description: "How data is stored, found and combined, and kept correct when many people use it at once.",
    topics: [
      ...ready("db"),
      { id: "transactions", title: "Transactions", description: "All or nothing, even if the power fails.", available: false },
      { id: "concurrency", title: "Concurrency control", description: "Locks, and what goes wrong without them.", available: false },
      { id: "normalization", title: "Normalization", description: "Splitting tables so that each fact is stored once.", available: false },
    ],
  },
];

export const findSubject = (id: string) => SUBJECTS.find((s) => s.id === id);
export const findLesson = (subjectId: string, topicId: string) =>
  LESSONS.find((l) => l.subjectId === subjectId && l.topicId === topicId);
