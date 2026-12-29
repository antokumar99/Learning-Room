import { GENERATORS } from "@/modules/generators";
import type { Question } from "@/types/question";
import { INDEXING_QUESTIONS } from "./db/indexing";
import { JOINS_QUESTIONS } from "./db/joins";
import { ARRAYS_QUESTIONS } from "./dsa/arrays";
import { GRAPHS_QUESTIONS } from "./dsa/graphs";
import { LINKED_LIST_QUESTIONS } from "./dsa/linked-list";
import { SEARCHING_QUESTIONS } from "./dsa/searching-questions";
import { SORTING_QUESTIONS } from "./dsa/sorting-questions";
import { STACK_QUEUE_QUESTIONS } from "./dsa/stack-queue";
import { TREES_QUESTIONS } from "./dsa/trees";
import { DEADLOCK_QUESTIONS } from "./os/deadlock";
import { DISK_QUESTIONS } from "./os/disk";
import { PAGING_QUESTIONS } from "./os/paging";
import { SCHEDULING_QUESTIONS } from "./os/scheduling";
import { TRANSLATION_QUESTIONS } from "./os/translation";

export const QUESTIONS: readonly Question[] = [
  ...ARRAYS_QUESTIONS,
  ...SEARCHING_QUESTIONS,
  ...SORTING_QUESTIONS,
  ...STACK_QUEUE_QUESTIONS,
  ...LINKED_LIST_QUESTIONS,
  ...TREES_QUESTIONS,
  ...GRAPHS_QUESTIONS,
  ...SCHEDULING_QUESTIONS,
  ...DEADLOCK_QUESTIONS,
  ...TRANSLATION_QUESTIONS,
  ...PAGING_QUESTIONS,
  ...DISK_QUESTIONS,
  ...INDEXING_QUESTIONS,
  ...JOINS_QUESTIONS,
];

const BY_ID = new Map(QUESTIONS.map((q) => [q.id, q]));

export const questionsFor = (topicId: string) => QUESTIONS.filter((q) => q.topicId === topicId);

/** Find a bank question, or rebuild a generated one from the seed in its id. */
export function findQuestion(id: string): Question | undefined {
  const match = /^generated-([a-z-]+)-(\d{1,10})$/.exec(id);
  return match ? GENERATORS.get(match[1]!)?.(Number(match[2])) : BY_ID.get(id);
}
