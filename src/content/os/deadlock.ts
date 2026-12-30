import type { Lesson } from "@/types/lesson";
import type { Question } from "@/types/question";
import { bank } from "../question-bank";
import { OSC } from "./scheduling";

const facts = (purpose: string, when: string, maximum: string) =>
  [
    ["Purpose", purpose],
    ["When it runs", when],
    ["Must know maximum needs", maximum],
  ] as const;

export const DEADLOCK_LESSON: Lesson = {
  topicId: "deadlock",
  subjectId: "os",
  title: "Deadlock",
  description: "When processes wait for each other forever, and how to see it coming.",
  objectives: [
    "Find a deadlock in a resource graph",
    "Name the four conditions for a deadlock",
    "Decide whether a state is safe with the banker's algorithm",
  ],
  prerequisites: ["What a process is", "Graphs and cycles"],
  visualization: "structure",
  requiredAccuracy: 0.7,
  variants: [
    {
      id: "deadlock-detection",
      title: "Deadlock detection",
      idea: "If you follow who waits for whom and come back to the start, nobody in that circle can go on.",
      theory: [
        "Processes share resources such as files, locks and printers. If one process holds a resource, others that want it have to wait.",
        "A deadlock needs four conditions at once. The resource can be used by only one process at a time (mutual exclusion). Processes keep what they hold while they wait (hold and wait). Nothing can be taken away by force (no preemption). And the processes wait for each other in a circle (circular wait).",
        "A resource graph shows this as arrows. When every resource has a single unit, a circle in the graph means a deadlock, and no circle means there is none.",
        "A process outside the circle can be stuck too, if it waits for someone inside it. To get out, the system has to end a process or take a resource away. To prevent deadlocks, it is enough to break one of the four conditions, for example by always taking locks in the same order.",
      ],
      example: {
        input: "P1 holds R1 and waits for R2; P2 holds R2 and waits for R1",
        steps: ["P1 waits for R2, which P2 holds.", "P2 waits for R1, which P1 holds.", "That is a circle, so neither can ever continue."],
      },
      facts: facts("Find a deadlock", "From time to time", "No"),
      commonMistakes: [
        "Calling every long wait a deadlock. Without a circle, the wait ends at some point.",
        "Overlooking processes that wait for a member of the circle.",
        "Applying the circle rule to resources with several units. There, a circle is possible without a deadlock.",
      ],
      summary: "Four conditions, one circle. With single units, a circle and a deadlock are the same thing.",
      references: [OSC("sections 8.3 and 8.7")],
    },
    {
      id: "bankers",
      title: "Banker's algorithm",
      idea: "Only hand out resources if everyone could still finish in the worst case.",
      theory: [
        "Every process states in advance the most it may ever need. The need that is left is that maximum minus what it already holds.",
        "A state is safe if there is an order in which every process can finish, even if each one asks for everything it may still need. To find one, look for a process whose need fits into what is free. Let it finish and give back what it holds, then look again.",
        "If at some point nobody fits, the state is unsafe. That does not mean there is a deadlock now. It means that one can no longer be ruled out.",
        "Before granting a request, the system checks whether the state afterwards would be safe. If not, the process has to wait, even though the resource is free. The price is that maximum needs must be known in advance.",
      ],
      example: {
        input: "3 units free; P1 holds 5 of at most 10, P2 holds 2 of at most 4, P3 holds 2 of at most 9",
        steps: ["P1 may need 5 more, which does not fit. P2 may need 2, which does. It finishes, and 5 are free.", "P3 may need 7, which does not fit. P1 may need 5, which does. It finishes, and 10 are free.", "P3 fits as well. The state is safe, with the order P2, P1, P3."],
      },
      facts: facts("Avoid a deadlock", "Before each request is granted", "Yes"),
      commonMistakes: [
        "Comparing the maximum with what is free, instead of the need that is left.",
        "Giving back only what was free before, not everything the process holds.",
        "Thinking that an unsafe state is already a deadlock.",
      ],
      summary: "Safe means that at least one finishing order exists. Unsafe means that there is no guarantee.",
      references: [OSC("section 8.6")],
    },
  ],
};

export const DEADLOCK_QUESTIONS: readonly Question[] = [
  ...bank("deadlock", "deadlock-detection", [
    {
      id: "deadlock-conditions",
      type: "mcq",
      difficulty: "easy",
      text: "Which of these is not needed for a deadlock?",
      options: [
        { id: "a", text: "Processes keep what they hold while they wait" },
        { id: "b", text: "Processes wait for each other in a circle" },
        { id: "c", text: "The processes have the same priority" },
        { id: "d", text: "A resource can be used by only one process at a time" },
      ],
      correct: "c",
      hints: ["The four conditions are mutual exclusion, hold and wait, no preemption, and circular wait."],
      explanation: "Priority plays no part. The other three are conditions, and the fourth is that nothing can be taken away by force.",
      mistakes: [
        { answer: "a", why: "This is hold and wait, one of the four conditions." },
        { answer: "b", why: "This is circular wait, one of the four conditions." },
        { answer: "d", why: "This is mutual exclusion, one of the four conditions." },
      ],
    },
    {
      id: "deadlock-stuck",
      type: "numeric",
      difficulty: "medium",
      text: "Each resource has one unit. P1 holds R1 and waits for R2. P2 holds R2 and waits for R3. P3 holds R3 and waits for R1. P4 waits for R1. How many processes can never continue?",
      correct: 4,
      hints: ["Find the circle first.", "Then ask who is waiting for someone in the circle."],
      explanation: "P1, P2 and P3 wait in a circle. P4 waits for R1, which P1 will never give back.",
      mistakes: [
        { answer: 3, why: "That is the circle. P4 waits for a process in it, so it is stuck too." },
        { answer: 0, why: "Follow the arrows from P1: P2, P3, and back to P1." },
      ],
    },
    {
      id: "deadlock-chain",
      type: "boolean",
      difficulty: "easy",
      text: "P1 waits for P2, P2 waits for P3, and P3 is running normally. This is a deadlock.",
      correct: false,
      hints: ["Is there a circle?"],
      explanation: "P3 will finish and release what it holds. Then P2 can go on, and after it P1.",
      mistakes: [{ answer: true, why: "It is only a chain. It ends at P3, which is not waiting for anyone." }],
    },
    {
      id: "deadlock-order",
      type: "mcq",
      difficulty: "medium",
      text: "All programs must take locks in the same fixed order. Which condition for a deadlock does this rule out?",
      options: [
        { id: "a", text: "Mutual exclusion" },
        { id: "b", text: "Hold and wait" },
        { id: "c", text: "No preemption" },
        { id: "d", text: "Circular wait" },
      ],
      correct: "d",
      hints: ["Suppose everyone takes R1 before R2. Can P1 hold R2 while it waits for R1?"],
      explanation: "In a circle, at least one process would have to wait for a lock that comes earlier than one it holds. The rule forbids that.",
      mistakes: [
        { answer: "a", why: "A lock still belongs to one process at a time." },
        { answer: "b", why: "A process may still hold one lock while it waits for the next." },
        { answer: "c", why: "Locks still cannot be taken away by force." },
      ],
    },
  ]),
  ...bank("deadlock", "bankers", [
    {
      id: "bankers-need",
      type: "numeric",
      difficulty: "easy",
      text: "A process may need at most 7 units in total and holds 2 now. How many more may it still ask for?",
      correct: 5,
      hints: ["The need that is left is the maximum minus what it holds."],
      explanation: "7 - 2 = 5.",
      mistakes: [
        { answer: 7, why: "7 is the total, and it includes the 2 units it already holds." },
        { answer: 9, why: "Subtract what it holds. Do not add it." },
      ],
    },
    {
      id: "bankers-return",
      type: "numeric",
      difficulty: "medium",
      text: "3 units are free. P2 holds 2 units and may need 4 in total. How many units are free once P2 has finished?",
      correct: 5,
      hints: ["P2 borrows up to 2 more, finishes, and gives everything back."],
      explanation: "The 2 extra units come back as well, so only what it held before is gained: 3 + 2 = 5.",
      mistakes: [
        { answer: 7, why: "Its maximum is 4, but 2 of those came from the free units in the first place." },
        { answer: 3, why: "P2 also gives back the 2 units it holds now." },
        { answer: 1, why: "That is while P2 is running with everything it may need. Afterwards it gives all of it back." },
      ],
    },
    {
      id: "bankers-order",
      type: "sequence",
      difficulty: "hard",
      text: "3 units are free. P1 holds 5 and may need 10 in total. P2 holds 2 and may need 4. P3 holds 2 and may need 9. In which order can they be sure to finish? Enter the process numbers.",
      correct: [2, 1, 3],
      hints: ["The needs that are left are 5, 2 and 7.", "After P2, 5 units are free."],
      explanation: "P2 needs 2 and fits. Then 5 are free, which is enough for P1. Then 10 are free, which is enough for P3.",
      mistakes: [
        { answer: [1, 2, 3], why: "P1 may need 5 more, and only 3 are free." },
        { answer: [2, 3, 1], why: "After P2, 5 units are free, but P3 may need 7." },
      ],
    },
    {
      id: "bankers-unsafe",
      type: "boolean",
      difficulty: "medium",
      text: "An unsafe state always leads to a deadlock.",
      correct: false,
      hints: ["Does every process really ask for its maximum?"],
      explanation: "Processes may ask for less than their maximum or give something back early. Unsafe only means that a deadlock cannot be ruled out.",
      mistakes: [{ answer: true, why: "It leads to one only in the worst case. The processes may never ask for everything they said they might need." }],
    },
  ]),
];
