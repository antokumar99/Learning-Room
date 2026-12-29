import type { Lesson } from "@/types/lesson";
import type { Question } from "@/types/question";
import { bank } from "../question-bank";
import { OSC } from "./scheduling";

const facts = (rule: string, usable: string, anomaly: string) =>
  [
    ["Replaces", rule],
    ["Usable in practice", usable],
    ["More frames can hurt", anomaly],
  ] as const;

export const PAGING_LESSON: Lesson = {
  topicId: "page-replacement",
  subjectId: "os",
  title: "Page replacement",
  description: "When memory is full, which page should make room?",
  objectives: [
    "Fill in a frame table for a list of page references",
    "Count page faults for FIFO, LRU and the optimal method",
    "Explain Belady's anomaly",
    "Say why the optimal method is only a yardstick",
  ],
  prerequisites: ["What memory and disk are for", "Queues"],
  visualization: "structure",
  requiredAccuracy: 0.7,
  variants: [
    {
      id: "fifo",
      title: "FIFO replacement",
      idea: "Replace the page that has been in memory longest.",
      theory: [
        "A program's memory is divided into pages of equal size, and real memory into frames of the same size. Not every page has to be in a frame. The rest wait on disk.",
        "If a program needs a page that is not in memory, that is a page fault. The page has to be fetched from disk, which takes many thousands of times longer than reading memory. So the aim is to have few faults.",
        "When all frames are full, one page has to leave. FIFO, first in first out, takes the one that was loaded first.",
        "That is easy to do, but age says little about use. A page that is needed all the time gets replaced as soon as it is the oldest. FIFO can even cause more faults with more frames, which is known as Belady's anomaly.",
      ],
      example: {
        input: "pages 1, 2, 3, 1, 4, 1 with 3 frames",
        steps: ["1, 2 and 3 are loaded, with 3 faults. Then 1 is a hit.", "4 is needed. 1 was loaded first, so it is replaced, although it was just used.", "1 is needed again, and that is another fault. In total there are 5."],
      },
      facts: facts("Loaded first", "Yes", "Yes"),
      commonMistakes: [
        "Treating a hit as if the page had been loaded again. In FIFO, a hit changes nothing.",
        "Forgetting to count the faults while memory is still filling up.",
        "Assuming that more frames always mean fewer faults.",
      ],
      summary: "Simple, but blind to how pages are used.",
      references: [OSC("section 10.4")],
    },
    {
      id: "lru",
      title: "LRU replacement",
      idea: "Replace the page that has gone unused for longest.",
      theory: [
        "Programs tend to use the same pages again and again for a while. This is called locality. So the recent past is a good guide to the near future.",
        "LRU, least recently used, replaces the page whose last use was longest ago. Unlike in FIFO, every hit matters, because it makes that page the most recent one.",
        "With LRU, more frames never cause more faults.",
        "Keeping an exact record of every use is expensive, since memory is read all the time. Real systems usually approximate LRU with a single bit per page that shows whether it was used lately.",
      ],
      example: {
        input: "pages 1, 2, 3, 1, 4, 1 with 3 frames",
        steps: ["1, 2 and 3 are loaded, with 3 faults. Then 1 is a hit and becomes the most recent.", "4 is needed. 2 was used longest ago, so it is replaced.", "1 is still there, so that is a hit. In total there are 4 faults."],
      },
      facts: facts("Used longest ago", "Approximated", "No"),
      commonMistakes: [
        "Not updating the order after a hit.",
        "Mixing up least recently used with least often used.",
        "Replacing the page that was loaded first, which is FIFO.",
      ],
      summary: "Uses the past to guess the future. Close to the best in many programs.",
      references: [OSC("section 10.4")],
    },
    {
      id: "optimal",
      title: "Optimal replacement",
      idea: "Replace the page that will not be needed for the longest time.",
      theory: [
        "If the future were known, the best choice would be clear: give up the page whose next use is furthest away, or one that is never used again. No method can cause fewer faults.",
        "A real system cannot do this, because it does not know what a program will need next.",
        "It is still useful as a yardstick. If a practical method comes close to the optimal number of faults, there is little left to gain.",
      ],
      example: {
        input: "pages 1, 2, 3, 1, 4, 1, 2 with 3 frames",
        steps: ["1, 2 and 3 are loaded, with 3 faults. Then 1 is a hit.", "4 is needed. 1 and 2 are used again, but 3 never is, so 3 is replaced.", "1 and 2 are both hits. In total there are 4 faults."],
      },
      facts: facts("Needed again latest", "No", "No"),
      commonMistakes: [
        "Looking back instead of ahead. That is LRU.",
        "Replacing the page that is used least often from now on. Only its next use counts.",
        "Thinking that a system could use it if it were clever enough.",
      ],
      summary: "The fewest faults possible. It needs to know the future, so it serves for comparison.",
      references: [OSC("section 10.4")],
    },
  ],
};

const BELADY = "1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5";

export const PAGING_QUESTIONS: readonly Question[] = [
  ...bank("page-replacement", "fifo", [
    {
      id: "fifo-faults",
      type: "numeric",
      difficulty: "medium",
      text: "A program needs pages 1, 2, 3, 1, 4, 1, 5 in that order. Memory has 3 empty frames. How many page faults does FIFO cause?",
      correct: 6,
      hints: ["The first three uses are all faults.", "When 4 is needed, 1 is the oldest page, even though it was just used."],
      explanation: "1, 2 and 3 are faults, 1 is a hit, 4 replaces 1, 1 replaces 2, and 5 replaces 3. That is 6 faults.",
      mistakes: [
        { answer: 5, why: "Did 1 stay in memory when 4 came? In FIFO, a hit does not make a page younger." },
        { answer: 3, why: "The faults while memory fills up count, and so do the later ones." },
        { answer: 1, why: "That is the number of hits." },
      ],
    },
    {
      id: "fifo-anomaly",
      type: "numeric",
      difficulty: "hard",
      text: `With FIFO, the pages ${BELADY} cause 9 faults in 3 frames. How many do they cause in 4 frames?`,
      correct: 10,
      hints: ["Fill in the table. After 1, 2, 3, 4 there are two hits.", "When 5 is needed, 1 is replaced. What is needed next?"],
      explanation: "After two hits, every page that is needed has just been replaced. That gives 10 faults, one more than with 3 frames.",
      mistakes: [
        { answer: 9, why: "That is the result for 3 frames. Fill in the table again with 4." },
        { answer: 8, why: "That is the result for LRU with 4 frames." },
        { answer: 6, why: "That is the optimal result with 4 frames." },
      ],
    },
    {
      id: "fifo-hit",
      type: "boolean",
      difficulty: "easy",
      text: "In FIFO, a hit protects a page from being replaced next.",
      correct: false,
      hints: ["What does FIFO look at: when a page was loaded, or when it was used?"],
      explanation: "Only the time of loading counts, and a hit does not change it.",
      mistakes: [{ answer: true, why: "That is true for LRU. FIFO only looks at when a page was loaded." }],
    },
    {
      id: "fifo-fault-meaning",
      type: "mcq",
      difficulty: "easy",
      text: "What is a page fault?",
      options: [
        { id: "a", text: "An error that ends the program" },
        { id: "b", text: "A page that is damaged on disk" },
        { id: "c", text: "A page that is needed but not in memory" },
        { id: "d", text: "A page that is replaced too early" },
      ],
      correct: "c",
      hints: ["What does the system have to do when it happens?"],
      explanation: "The system fetches the page from disk, and the program carries on. It only costs time.",
      mistakes: [
        { answer: "a", why: "Despite the name, it is a normal event. The program continues once the page is loaded." },
        { answer: "b", why: "Nothing is damaged. The page just is not in memory at the moment." },
        { answer: "d", why: "That can lead to a page fault later, but it is not what the word means." },
      ],
    },
  ]),
  ...bank("page-replacement", "lru", [
    {
      id: "lru-faults",
      type: "numeric",
      difficulty: "medium",
      text: "A program needs pages 1, 2, 3, 1, 4, 1, 5 in that order. Memory has 3 empty frames. How many page faults does LRU cause?",
      correct: 5,
      hints: ["When 4 is needed, which page was used longest ago?", "1 was used just before, so 2 has to go."],
      explanation: "1, 2 and 3 are faults, 1 is a hit, 4 replaces 2, 1 is a hit, and 5 replaces 3. That is 5 faults.",
      mistakes: [
        { answer: 6, why: "That is FIFO. In LRU, the hit on 1 keeps it in memory." },
        { answer: 2, why: "That is the number of hits." },
      ],
    },
    {
      id: "lru-victim",
      type: "numeric",
      difficulty: "easy",
      text: "Memory has 3 frames. The pages 4, 7, 2, 4, 7 have been used in that order, and now page 9 is needed. Which page does LRU replace?",
      correct: 2,
      hints: ["Read the list backwards. Which page do you meet last?"],
      explanation: "7 was used last, 4 before that, and 2 before that.",
      mistakes: [
        { answer: 4, why: "4 was loaded first, but it has been used again since. That would be FIFO." },
        { answer: 7, why: "7 is the most recently used page." },
        { answer: 9, why: "9 is the page that is being loaded." },
      ],
    },
    {
      id: "lru-idea",
      type: "mcq",
      difficulty: "medium",
      text: "Why does LRU work well for many programs?",
      options: [
        { id: "a", text: "Pages used lately are likely to be used again soon" },
        { id: "b", text: "It knows which pages will be needed" },
        { id: "c", text: "Old pages are always larger" },
        { id: "d", text: "It never replaces a page" },
      ],
      correct: "a",
      hints: ["Think of a loop that runs through the same few pages."],
      explanation: "This property is called locality. Loops and data that are used together keep a program on a few pages for a while.",
      mistakes: [
        { answer: "b", why: "It only guesses from the past. Knowing the future is the optimal method." },
        { answer: "c", why: "All pages have the same size." },
        { answer: "d", why: "It has to replace pages whenever memory is full." },
      ],
    },
    {
      id: "lru-more-frames",
      type: "boolean",
      difficulty: "hard",
      text: "With LRU, adding frames can never cause more page faults for the same list of pages.",
      correct: true,
      hints: ["Compare the pages held by 3 frames and by 4 frames at any moment."],
      explanation: "With n frames, LRU holds the n pages used most recently. With n + 1 frames it holds the same pages and one more, so every hit stays a hit.",
      mistakes: [{ answer: false, why: "That can happen with FIFO. LRU with more frames always holds everything it would hold with fewer." }],
    },
  ]),
  ...bank("page-replacement", "optimal", [
    {
      id: "optimal-faults",
      type: "numeric",
      difficulty: "hard",
      text: `A program needs pages ${BELADY} in that order. Memory has 3 empty frames. How many page faults does the optimal method cause?`,
      correct: 7,
      hints: ["When 4 is needed, look ahead: which of 1, 2 and 3 is needed last?", "3 goes, because 1 and 2 are needed sooner."],
      explanation: "Faults: 1, 2, 3, then 4 replaces 3, 5 replaces 4, 3 replaces a page that is never needed again, and so does 4. That is 7.",
      mistakes: [
        { answer: 9, why: "That is the result for FIFO." },
        { answer: 10, why: "That is the result for LRU." },
        { answer: 5, why: "Those are the hits. The other 7 are faults." },
      ],
    },
    {
      id: "optimal-victim",
      type: "numeric",
      difficulty: "medium",
      text: "Memory holds pages 1, 2 and 3. Page 4 is needed now, and after it pages 2, 1, 2, 3, 1. Which page does the optimal method replace?",
      correct: 3,
      hints: ["Find the next use of each page."],
      explanation: "2 is needed first, then 1, and 3 only after that.",
      mistakes: [
        { answer: 1, why: "1 is needed again before 3 is. Only the next use counts, not the last one." },
        { answer: 2, why: "2 is needed again straight away." },
        { answer: 4, why: "4 is the page that is being loaded." },
      ],
    },
    {
      id: "optimal-use",
      type: "mcq",
      difficulty: "easy",
      text: "What is the optimal method used for?",
      options: [
        { id: "a", text: "It is the standard method in most systems" },
        { id: "b", text: "To measure how good other methods are" },
        { id: "c", text: "To repair damaged pages" },
        { id: "d", text: "Only for small programs" },
      ],
      correct: "b",
      hints: ["What would a real system have to know in order to use it?"],
      explanation: "It gives the lowest possible number of faults, so other methods can be compared with it.",
      mistakes: [
        { answer: "a", why: "It cannot run in a real system, because the future is not known." },
        { answer: "c", why: "Page replacement has nothing to do with damage." },
        { answer: "d", why: "The size of the program does not help. The future is unknown for small ones too." },
      ],
    },
    {
      id: "optimal-bound",
      type: "boolean",
      difficulty: "easy",
      text: "For some lists of pages, LRU causes fewer faults than the optimal method.",
      correct: false,
      hints: ["What does optimal mean?"],
      explanation: "No method can beat the optimal one. LRU can equal it at best.",
      mistakes: [{ answer: true, why: "The optimal number is the lowest possible. LRU can only equal it." }],
    },
  ]),
];
