import type { Lesson } from "@/types/lesson";
import type { Question } from "@/types/question";
import { bank } from "../question-bank";
import { OSC } from "./scheduling";

const facts = (solves: string, reads: string, price: string) =>
  [
    ["Solves", solves],
    ["Memory reads per access", reads],
    ["Price", price],
  ] as const;

export const TRANSLATION_LESSON: Lesson = {
  topicId: "address-translation",
  subjectId: "os",
  title: "Address translation",
  description: "How the address a program uses becomes a real place in memory.",
  objectives: [
    "Split an address into page and offset",
    "Translate a virtual address by hand",
    "Work out average access times with a TLB",
    "Explain why page tables have several levels",
  ],
  prerequisites: ["Division with remainder", "Binary numbers"],
  visualization: "structure",
  requiredAccuracy: 0.7,
  variants: [
    {
      id: "page-table",
      title: "Page table lookup",
      idea: "Find out which page the address is on, look up its frame, and keep the place within the page.",
      theory: [
        "Every program sees memory as if it had it to itself, starting at address 0. These are virtual addresses. The hardware translates each one into a physical address, the real place in memory.",
        "Memory is handled in blocks. A program's blocks are called pages, and the blocks of real memory are called frames. Both have the same size.",
        "Dividing the address by the page size gives the page number. The remainder is the offset, the place within the page. The page table says which frame holds the page. The offset stays the same.",
        "Neighbouring pages can be in frames that are far apart, and the program never notices. A page can also be missing from memory. Using it causes a page fault, and the system loads it from disk.",
      ],
      example: {
        input: "address 2100, pages of 1024 bytes, pages 0 to 3 in frames 5, 2, 7, 4",
        steps: ["2100 ÷ 1024 is 2, remainder 52. So it is byte 52 of page 2.", "Page 2 is in frame 7.", "The physical address is 7 × 1024 + 52 = 7220."],
      },
      facts: facts("Finding a page", "2", "Every access takes twice as long"),
      commonMistakes: [
        "Looking up the offset as well. Only the page number changes.",
        "Rounding the page number up instead of down.",
        "Adding the frame number to the offset without multiplying it by the page size.",
      ],
      summary: "Page number to frame number, and the offset stays.",
      references: [OSC("section 9.3")],
    },
    {
      id: "tlb",
      title: "TLB",
      idea: "Remember the latest translations, so that the page table is rarely needed.",
      theory: [
        "The page table is itself in memory. Without help, every access would need two memory reads: one for the table and one for the data.",
        "The TLB, or translation lookaside buffer, is a small and very fast store in the processor. It keeps the translations that were used most recently.",
        "On a hit, the frame is known at once. On a miss, the page table has to be read, and the translation is added to the TLB. If it is full, an older one has to go. Here that is the one used longest ago.",
        "Programs stay on a few pages for a while, so even a small TLB has mostly hits. The average access time is the hit rate times the time for a hit, plus the miss rate times the time for a miss.",
      ],
      example: {
        input: "TLB 1 ns, memory 100 ns, and 80% of the accesses are hits",
        steps: ["A hit takes 1 + 100 = 101 ns.", "A miss takes 1 + 100 + 100 = 201 ns.", "The average is 0.8 × 101 + 0.2 × 201 = 121 ns."],
      },
      facts: facts("Slow lookups", "1 or 2", "Extra hardware"),
      commonMistakes: [
        "Leaving out the time for the data itself on a hit.",
        "Forgetting that the TLB was searched on a miss too.",
        "Confusing a TLB miss with a page fault. After a miss, the page is usually still in memory.",
      ],
      summary: "A small memory for recent translations. It makes paging nearly as fast as no paging at all.",
      references: [OSC("section 9.3")],
    },
    {
      id: "two-level",
      title: "Two-level page table",
      idea: "Split the page table into parts, and store only the parts that are used.",
      theory: [
        "A page table needs an entry for every page a program could use, even if it uses only a few. With 32-bit addresses and pages of 4 KB, that is about a million entries for each program.",
        "So the table is cut into pieces. An outer table says where each piece, called an inner table, can be found. If a whole region is unused, its inner table simply does not exist.",
        "The address is split into three parts: the index in the outer table, the index in the inner table, and the offset. In this example they have 2, 2 and 4 bits.",
        "The saving in space costs time. A translation now needs two reads before the data can be read. This makes the TLB even more important.",
      ],
      example: {
        input: "address 155, with page 9 in frame 6",
        steps: ["155 is 10 01 1011 in binary: outer 2, inner 1, offset 11.", "Entry 2 of the outer table leads to an inner table. Its entry 1 says frame 6.", "The physical address is 6 × 16 + 11 = 107."],
      },
      facts: facts("Very large tables", "3", "One more read on every miss"),
      commonMistakes: [
        "Taking the bits in the wrong order. The outer index comes first.",
        "Thinking that it makes translation faster. It saves space, not time.",
        "Assuming that every inner table exists.",
      ],
      summary: "Saves space for unused regions, at the price of an extra read.",
      references: [OSC("section 9.4")],
    },
  ],
};

export const TRANSLATION_QUESTIONS: readonly Question[] = [
  ...bank("address-translation", "page-table", [
    {
      id: "translate-page",
      type: "numeric",
      difficulty: "easy",
      text: "Pages are 256 bytes long. On which page is virtual address 1000?",
      correct: 3,
      hints: ["Divide the address by the page size and round down."],
      explanation: "1000 ÷ 256 is 3, remainder 232. Pages are counted from 0.",
      mistakes: [
        { answer: 4, why: "Round down, not up. Page 4 starts at 1024." },
        { answer: 232, why: "That is the offset." },
      ],
    },
    {
      id: "translate-offset",
      type: "numeric",
      difficulty: "easy",
      text: "Pages are 1024 bytes long. What is the offset of virtual address 3000?",
      correct: 952,
      hints: ["The offset is the remainder after dividing by the page size.", "Page 2 starts at 2048."],
      explanation: "3000 - 2 × 1024 = 952.",
      mistakes: [
        { answer: 2, why: "That is the page number." },
        { answer: 1976, why: "That is still larger than a page. Subtract the page size once more." },
      ],
    },
    {
      id: "translate-physical",
      type: "numeric",
      difficulty: "medium",
      text: "Pages are 1024 bytes long. Pages 0 to 3 are in frames 5, 2, 7 and 4. What is the physical address of virtual address 2100?",
      correct: 7220,
      hints: ["2100 is on page 2, with offset 52.", "Page 2 is in frame 7."],
      explanation: "7 × 1024 + 52 = 7220.",
      mistakes: [
        { answer: 59, why: "Multiply the frame number by the page size before adding the offset." },
        { answer: 7168, why: "That is the start of the frame. Add the offset, 52." },
        { answer: 2100, why: "That is the virtual address. Page 2 is in frame 7." },
        { answer: 2100 + 7 * 1024, why: "The virtual address already includes the start of page 2. Add only the offset." },
      ],
    },
    {
      id: "translate-same-offset",
      type: "boolean",
      difficulty: "easy",
      text: "The offset is the same in the virtual and in the physical address.",
      correct: true,
      hints: ["Pages and frames have the same size."],
      explanation: "A page is placed in a frame as a whole, so every byte keeps its place within it.",
      mistakes: [{ answer: false, why: "Only the page number is replaced by a frame number. The place within the page does not change." }],
    },
  ]),
  ...bank("address-translation", "tlb", [
    {
      id: "tlb-hit-time",
      type: "numeric",
      difficulty: "easy",
      text: "Looking in the TLB takes 1 ns, and a memory read takes 100 ns. How many nanoseconds does an access take on a TLB hit?",
      correct: 101,
      hints: ["The TLB gives the frame. What still has to be read?"],
      explanation: "1 ns for the TLB and 100 ns for the data itself.",
      mistakes: [
        { answer: 1, why: "The TLB only gives the address. The data still has to be read from memory." },
        { answer: 201, why: "That is a miss, where the page table is read as well." },
        { answer: 100, why: "Add the time for looking in the TLB." },
      ],
    },
    {
      id: "tlb-count",
      type: "numeric",
      difficulty: "medium",
      text: "A TLB has 2 entries, starts empty, and replaces the one used longest ago. A program needs pages 1, 2, 1, 3, 1, 2. How many are hits?",
      correct: 2,
      hints: ["The first use of each page is a miss.", "When 3 comes in, was 1 or 2 used longest ago?"],
      explanation: "1 miss, 2 miss, 1 hit, 3 miss in place of 2, 1 hit, 2 miss.",
      mistakes: [
        { answer: 4, why: "That is the number of misses." },
        { answer: 3, why: "Page 2 was replaced when 3 came in, so its second use is a miss." },
      ],
    },
    {
      id: "tlb-average",
      type: "numeric",
      difficulty: "hard",
      text: "The TLB takes 1 ns and a memory read 100 ns. 8 of 10 accesses are TLB hits. What is the average access time in nanoseconds?",
      correct: 121,
      hints: ["A hit takes 101 ns, and a miss takes 201 ns.", "0.8 × 101 + 0.2 × 201"],
      explanation: "80.8 + 40.2 = 121 ns.",
      mistakes: [
        { answer: 151, why: "That is halfway between a hit and a miss. Hits are four times as common here." },
        { answer: 101, why: "That is only right if every access is a hit." },
        { answer: 120, why: "Count the 1 ns for looking in the TLB. It is needed every time." },
      ],
    },
    {
      id: "tlb-why",
      type: "mcq",
      difficulty: "easy",
      text: "Why does even a small TLB have mostly hits?",
      options: [
        { id: "a", text: "Programs use the same few pages for a while" },
        { id: "b", text: "It holds the whole page table" },
        { id: "c", text: "It guesses the next page at random" },
        { id: "d", text: "Most programs have only one page" },
      ],
      correct: "a",
      hints: ["Think of a loop, or of reading through an array."],
      explanation: "This is locality again. After the first access to a page, many more usually follow.",
      mistakes: [
        { answer: "b", why: "It is far too small for that. It keeps only recent translations." },
        { answer: "c", why: "It does not guess. It keeps what was used recently." },
        { answer: "d", why: "Programs have many pages, but they work on only a few at a time." },
      ],
    },
  ]),
  ...bank("address-translation", "two-level", [
    {
      id: "two-level-outer",
      type: "numeric",
      difficulty: "medium",
      text: "An 8-bit address has 2 bits for the outer table, 2 for the inner table and 4 for the offset. Address 155 is 10011011 in binary. Which entry of the outer table is used?",
      correct: 2,
      hints: ["Take the first two bits: 10."],
      explanation: "10 in binary is 2.",
      mistakes: [
        { answer: 1, why: "That is the inner index, from the next two bits, 01." },
        { answer: 9, why: "That is the whole page number, from the first four bits." },
        { answer: 10, why: "10 is written in binary here. Its value is 2." },
      ],
    },
    {
      id: "two-level-physical",
      type: "numeric",
      difficulty: "medium",
      text: "Pages are 16 bytes long. Address 155 is byte 11 of page 9, and page 9 is in frame 6. What is the physical address?",
      correct: 107,
      hints: ["The frame starts at 6 × 16."],
      explanation: "6 × 16 + 11 = 107.",
      mistakes: [
        { answer: 17, why: "Multiply the frame number by 16 before adding the offset." },
        { answer: 96, why: "That is the start of the frame. Add the offset." },
        { answer: 155, why: "That is the virtual address." },
      ],
    },
    {
      id: "two-level-reads",
      type: "numeric",
      difficulty: "easy",
      text: "How many memory reads does one access need with a two-level page table and no TLB, counting the data itself?",
      correct: 3,
      hints: ["One for each table, and then the data."],
      explanation: "The outer table, the inner table and the data.",
      mistakes: [
        { answer: 2, why: "Those are the two tables. The data still has to be read." },
        { answer: 1, why: "Both tables are in memory too, so each needs a read." },
      ],
    },
    {
      id: "two-level-why",
      type: "mcq",
      difficulty: "medium",
      text: "What is the main reason for using several levels of page tables?",
      options: [
        { id: "a", text: "Translation becomes faster" },
        { id: "b", text: "Parts of the table that are not used need not be stored" },
        { id: "c", text: "There are no more page faults" },
        { id: "d", text: "Pages can have different sizes" },
      ],
      correct: "b",
      hints: ["What happens to an inner table if none of its pages is used?"],
      explanation: "Most programs use a small part of their address space, so most inner tables do not have to exist.",
      mistakes: [
        { answer: "a", why: "It becomes slower, because one more table has to be read." },
        { answer: "c", why: "Pages can still be missing from memory." },
        { answer: "d", why: "The pages here all have the same size, whatever the number of levels." },
      ],
    },
  ]),
];
