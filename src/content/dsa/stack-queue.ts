import type { Lesson } from "@/types/lesson";
import type { Question } from "@/types/question";
import { bank } from "../question-bank";
import { clrs } from "./references";

export const STACK_QUEUE_LESSON: Lesson = {
  topicId: "stack-queue",
  subjectId: "dsa",
  title: "Stack and queue",
  description: "Two ways to line values up: last in first out, and first in first out.",
  objectives: [
    "Predict which value comes out next",
    "Trace a series of operations by hand",
    "Explain overflow, underflow and wrapping around",
    "Choose between a stack and a queue for a task",
  ],
  prerequisites: ["Arrays and indices", "Remainders (mod)"],
  visualization: "structure",
  requiredAccuracy: 0.7,
  variants: [
    {
      id: "stack",
      title: "Stack",
      idea: "The value added last is the first to come out.",
      theory: [
        "A stack allows changes at one end only, called the top. push adds a value there and pop takes the top value away. This is known as last in, first out.",
        "Stored in an array, a stack needs one extra number: top, the count of values. A push writes at index top, and a pop reads at top - 1. No other value moves.",
        "Popping an empty stack is called underflow. Pushing onto a full one is overflow. Both have to be checked for before the array is touched.",
      ],
      example: {
        input: "push 5, push 8, pop, push 2",
        steps: ["push 5 and push 8. The stack is 5, 8, with 8 on top.", "pop returns 8, the latest value.", "push 2. The stack is 5, 2, with 2 on top."],
      },
      complexity: { best: "O(1)", average: "O(1)", worst: "O(1)", memory: "O(n)" },
      commonMistakes: [
        "Expecting the oldest value to come out. That is a queue.",
        "Popping without checking whether the stack is empty.",
        "Reading at index top, which is the next free place, not the top value.",
      ],
      summary: "Last in, first out. Used for undo, for matching brackets, and for keeping track of function calls.",
      references: [clrs("section 10.1")],
    },
    {
      id: "queue",
      title: "Queue",
      idea: "The value that has waited longest is the first to come out.",
      theory: [
        "Values join a queue at the back (enqueue) and leave from the front (dequeue). This is known as first in, first out.",
        "Moving every value forward after each dequeue would be slow. Instead, the front index moves on and leaves a free place behind it.",
        "To use those free places again, positions wrap around: after the last index comes index 0. The next free place is (front + count) mod capacity. This is called a circular queue.",
      ],
      example: {
        input: "enqueue 5, enqueue 8, dequeue, enqueue 2",
        steps: ["enqueue 5 and enqueue 8. 5 is at the front.", "dequeue returns 5, which waited longest.", "enqueue 2. The queue is 8, 2, with 8 at the front."],
      },
      complexity: { best: "O(1)", average: "O(1)", worst: "O(1)", memory: "O(n)" },
      commonMistakes: [
        "Forgetting mod, so the queue seems full although there are free places at the start.",
        "Using front == back to mean empty, when it can also mean full. Keeping a count avoids this.",
        "Moving all the values forward after each dequeue.",
      ],
      summary: "First in, first out. Used for print jobs, for messages waiting to be handled, and in breadth-first search.",
      references: [clrs("section 10.1")],
    },
  ],
};

export const STACK_QUEUE_QUESTIONS: readonly Question[] = [
  ...bank("stack-queue", "stack", [
    {
      id: "stack-top",
      type: "numeric",
      difficulty: "easy",
      text: "A stack starts empty. After push 4, push 9, pop, push 6, which value is on top?",
      correct: 6,
      hints: ["Write the stack down after every operation."],
      explanation: "9 is popped, then 6 is pushed. The stack is 4, 6 with 6 on top.",
      mistakes: [
        { answer: 4, why: "4 is at the bottom." },
        { answer: 9, why: "9 has been popped." },
      ],
    },
    {
      id: "stack-pops",
      type: "sequence",
      asks: "steps",
      difficulty: "medium",
      text: "A stack starts empty. Which values do the pops return, in order? push 1, push 2, push 3, pop, pop, push 4, pop, pop",
      correct: [3, 2, 4, 1],
      hints: ["The first pop returns the value pushed last before it.", "After two pops only 1 is left. Then 4 goes on top of it."],
      explanation: "3 and 2 come out, then 4 is pushed on top of 1, so 4 comes out before 1.",
      mistakes: [
        { answer: [1, 2, 3, 4], why: "That is the order for a queue." },
        { answer: [4, 3, 2, 1], why: "4 had not been pushed yet when the first pop happened." },
      ],
    },
    {
      id: "stack-underflow",
      type: "text",
      difficulty: "easy",
      text: "What is the word for popping from an empty stack?",
      accepted: ["underflow", "stack underflow"],
      hints: ["It is the opposite of overflow."],
      explanation: "Underflow means taking out more than is there. Overflow means putting in more than fits.",
      mistakes: [{ answer: "overflow", why: "Overflow is pushing onto a full stack." }],
    },
    {
      id: "stack-use",
      type: "mcq",
      difficulty: "medium",
      text: "Which task suits a stack best?",
      options: [
        { id: "a", text: "Serving customers in the order they arrive" },
        { id: "b", text: "Undoing the most recent change in an editor" },
        { id: "c", text: "Finding the smallest of many values" },
        { id: "d", text: "Reading the value at a given index" },
      ],
      correct: "b",
      hints: ["Which task always needs the latest item first?"],
      explanation: "Undo always needs the latest change, which is exactly what is on top.",
      mistakes: [
        { answer: "a", why: "The first to arrive should be served first. That is a queue." },
        { answer: "c", why: "A stack only shows its latest value, not its smallest." },
        { answer: "d", why: "That is what an array is for." },
      ],
    },
  ]),
  ...bank("stack-queue", "queue", [
    {
      id: "queue-front",
      type: "numeric",
      difficulty: "easy",
      text: "A queue starts empty. After enqueue 4, enqueue 9, dequeue, enqueue 6, which value is at the front?",
      correct: 9,
      hints: ["Which value left the queue?"],
      explanation: "4 joined first, so it left first. 9 has now waited longest.",
      mistakes: [
        { answer: 6, why: "6 joined last, so it is at the back." },
        { answer: 4, why: "4 has already left." },
      ],
    },
    {
      id: "queue-order",
      type: "sequence",
      asks: "steps",
      difficulty: "medium",
      text: "A queue starts empty. Which values do the dequeues return, in order? enqueue 1, enqueue 2, enqueue 3, dequeue, dequeue, enqueue 4, dequeue, dequeue",
      correct: [1, 2, 3, 4],
      hints: ["Does the order of joining ever change?"],
      explanation: "Values always leave a queue in the order they joined.",
      mistakes: [{ answer: [3, 2, 4, 1], why: "That is the order for a stack." }],
    },
    {
      id: "queue-wrap",
      type: "numeric",
      difficulty: "hard",
      text: "A circular queue has room for 5 values. front is 3 and it holds 4 values. At which index does the next value go?",
      correct: 2,
      hints: ["The next free place is (front + count) mod capacity."],
      explanation: "(3 + 4) mod 5 = 7 mod 5 = 2. The values fill indices 3, 4, 0 and 1.",
      mistakes: [
        { answer: 7, why: "There is no index 7. Take the remainder after dividing by 5." },
        { answer: 1, why: "Index 1 holds the last value. The next free place comes after it." },
        { answer: 4, why: "Index 4 is already taken. The values fill 3, 4, 0 and 1." },
      ],
    },
    {
      id: "queue-circular-why",
      type: "mcq",
      difficulty: "medium",
      text: "What does wrapping around achieve in a circular queue?",
      options: [
        { id: "a", text: "It keeps the values sorted" },
        { id: "b", text: "It lets the queue hold any number of values" },
        { id: "c", text: "It makes the newest value come out first" },
        { id: "d", text: "It reuses the places that dequeue has freed" },
      ],
      correct: "d",
      hints: ["What is left at the start of the array after several dequeues?"],
      explanation: "Without wrapping, the free places at the start could never be filled again.",
      mistakes: [
        { answer: "a", why: "A queue keeps the order of arrival, whatever the values are." },
        { answer: "b", why: "The capacity stays the same. Only its use improves." },
        { answer: "c", why: "The oldest value still comes out first." },
      ],
    },
  ]),
];
