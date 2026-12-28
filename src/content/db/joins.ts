import type { Lesson } from "@/types/lesson";
import type { Question } from "@/types/question";
import { bank } from "../question-bank";
import { DSC } from "./indexing";

const facts = (comparisons: string, memory: string, conditions: string) =>
  [
    ["Comparisons", comparisons],
    ["Extra memory", memory],
    ["Works for", conditions],
  ] as const;

export const JOINS_LESSON: Lesson = {
  topicId: "joins",
  subjectId: "db",
  title: "Join algorithms",
  description: "Three ways to match the rows of two tables, and when each one is used.",
  objectives: [
    "Trace each join on two small tables",
    "Count comparisons and result rows",
    "Handle keys that appear several times",
    "Choose a suitable join for a query",
  ],
  prerequisites: ["What a table and a row are", "Sorting", "Remainders (mod)"],
  visualization: "structure",
  requiredAccuracy: 0.7,
  variants: [
    {
      id: "nested-loop",
      title: "Nested loop join",
      idea: "Compare every row of one table with every row of the other.",
      theory: [
        "Data that belongs together is often stored in separate tables, such as customers and orders. A join brings it back together, by matching rows that have the same key, such as the customer's id.",
        "The simplest way is two loops, one inside the other. For tables with n and m rows, that makes n × m comparisons.",
        "If a key appears several times on both sides, every pair counts. Two customer rows and three order rows with the same key give six rows in the result.",
        "It is slow for large tables, but it has two strengths. It works for any condition, not only for equal keys. And if the inner table has an index on the key, the inner loop becomes a quick lookup.",
      ],
      example: {
        input: "left 1, 2, 3 and right 2, 3, 3",
        steps: ["1 is compared with 2, 3 and 3. There is no match.", "2 matches the first right row, and 3 matches the other two.", "9 comparisons give 3 rows: 2, 3, 3."],
      },
      facts: facts("n × m", "Almost none", "Any condition"),
      commonMistakes: [
        "Stopping at the first match. The same key may come again.",
        "Adding the table sizes instead of multiplying them.",
        "Expecting the result to have no more rows than the larger table.",
      ],
      summary: "Works for everything. Good for small tables, or with an index on the inner one.",
      references: [DSC("section 15.5")],
    },
    {
      id: "hash-join",
      title: "Hash join",
      idea: "Sort one table into buckets, so that each row of the other looks in only one.",
      theory: [
        "Rows can only match if their keys are equal, and equal keys always have the same hash value. So it is enough to compare rows from the same bucket.",
        "In the first phase, one table is read and each row is put into the bucket given by its hash. In the second phase, the other table is read once, and each row is compared only with the rows in its bucket.",
        "The simulation uses key mod 4 as its hash function. Different keys can end up in the same bucket, so the keys still have to be compared.",
        "The buckets have to be kept in memory, so the smaller table is used for them. This is often the fastest join for large tables, but it works only when the condition is that two values are equal.",
      ],
      example: {
        input: "left 1, 2, 5 and right 5, 2, 7, with key mod 4",
        steps: ["1 and 5 go into bucket 1, and 2 into bucket 2.", "5 looks in bucket 1 and is compared with 1 and 5. 2 looks in bucket 2.", "7 looks in bucket 3, which is empty. 3 comparisons instead of 9."],
      },
      facts: facts("About n + m", "The smaller table", "Equal keys only"),
      commonMistakes: [
        "Joining rows because they share a bucket, without comparing the keys.",
        "Building the buckets from the larger table.",
        "Using it for conditions such as less than.",
      ],
      summary: "Two passes and some memory. The usual choice for large tables and equal keys.",
      references: [DSC("section 15.5")],
    },
    {
      id: "merge-join",
      title: "Sort-merge join",
      idea: "Sort both tables, then walk through them side by side.",
      theory: [
        "If both tables are sorted by the key, one look at each current row says what to do. If one key is smaller, it can have no match further on, so its pointer moves.",
        "If the keys are equal, the rows are joined. When the same key appears several times, each left row is joined with every right row that has it. That is why the right pointer stays at the first of them until the left key changes.",
        "The merging itself reads each table about once. The expensive part is the sorting, but often it is not needed. The table may be stored in this order already, or an index can deliver it sorted.",
        "The result comes out sorted by the key, which helps if the query wants that anyway. The counts in the simulation leave out the comparisons for sorting.",
      ],
      example: {
        input: "left 3, 1, 5 and right 6, 3, 2",
        steps: ["Sorted: 1, 3, 5 and 2, 3, 6.", "1 is less than 2, so move left. 3 is greater than 2, so move right. 3 equals 3, so join.", "5 is greater than 3, so move right. 5 is less than 6, so move left. The left table is finished."],
      },
      facts: facts("About n + m, after sorting", "For sorting", "Mostly equal keys"),
      commonMistakes: [
        "Using it on tables that are not sorted.",
        "Moving both pointers after a match, which loses rows when keys repeat.",
        "Leaving out the cost of sorting when comparing methods.",
      ],
      summary: "Excellent when the tables are already sorted, and the result is sorted too.",
      references: [DSC("section 15.5")],
    },
  ],
};

export const JOINS_QUESTIONS: readonly Question[] = [
  ...bank("joins", "nested-loop", [
    {
      id: "nested-count",
      type: "numeric",
      difficulty: "easy",
      text: "A nested loop join is run on tables with 4 and 5 rows. How many comparisons does it make?",
      correct: 20,
      hints: ["Each of the 4 rows is compared with all 5."],
      explanation: "4 × 5 = 20.",
      mistakes: [
        { answer: 9, why: "Multiply the sizes. Do not add them." },
        { answer: 5, why: "That is only one pass of the inner loop." },
      ],
    },
    {
      id: "nested-result",
      type: "numeric",
      difficulty: "medium",
      text: "The left table has the keys 1, 2, 2, 3 and the right table has 2, 2, 3, 5. How many rows does the join on equal keys return?",
      correct: 5,
      hints: ["Each left 2 matches both right 2s."],
      explanation: "2 × 2 = 4 rows for key 2, and 1 row for key 3.",
      mistakes: [
        { answer: 3, why: "Each left row with key 2 pairs with both right rows, which makes 4 for that key." },
        { answer: 2, why: "That counts the matching keys. Repeated rows give several results." },
        { answer: 4, why: "Do not forget the row for key 3." },
      ],
    },
    {
      id: "nested-strength",
      type: "mcq",
      difficulty: "medium",
      text: "What can a nested loop join do that a hash join cannot?",
      options: [
        { id: "a", text: "Join tables that have the same key several times" },
        { id: "b", text: "Join on a condition such as \"less than\"" },
        { id: "c", text: "Join two tables of different sizes" },
        { id: "d", text: "Avoid comparing every pair" },
      ],
      correct: "b",
      hints: ["Hashing puts equal keys together. What about unequal ones?"],
      explanation: "It looks at every pair, so any condition can be tested.",
      mistakes: [
        { answer: "a", why: "A hash join handles that too." },
        { answer: "c", why: "Both can do that." },
        { answer: "d", why: "It is the other way round. The nested loop compares every pair." },
      ],
    },
    {
      id: "nested-index",
      type: "boolean",
      difficulty: "medium",
      text: "An index on the key of the inner table can make a nested loop join much faster.",
      correct: true,
      hints: ["What could replace the inner loop?"],
      explanation: "Instead of reading the whole inner table for each row, the matching rows are looked up in the index.",
      mistakes: [{ answer: false, why: "With an index, the inner loop becomes a lookup that reads only a few pages." }],
    },
  ]),
  ...bank("joins", "hash-join", [
    {
      id: "hash-bucket",
      type: "numeric",
      difficulty: "easy",
      text: "A hash join has 4 buckets, numbered 0 to 3, and uses key mod 4. Into which bucket does the key 14 go?",
      correct: 2,
      hints: ["What is left over when 14 is divided by 4?"],
      explanation: "14 = 3 × 4 + 2, so the remainder is 2.",
      mistakes: [
        { answer: 3, why: "3 is how often 4 fits into 14. The remainder counts." },
        { answer: 14, why: "There are only 4 buckets. Take the remainder after dividing by 4." },
      ],
    },
    {
      id: "hash-count",
      type: "numeric",
      difficulty: "hard",
      text: "The left keys 1, 2, 5 are put into 4 buckets by key mod 4. Then the right keys 5, 2, 7 each look in their bucket and are compared with every key there. How many comparisons are made?",
      correct: 3,
      hints: ["1 and 5 are both in bucket 1.", "7 looks in bucket 3."],
      explanation: "5 is compared with 1 and 5, 2 is compared with 2, and 7 finds an empty bucket: 2 + 1 + 0 = 3.",
      mistakes: [
        { answer: 9, why: "That is a nested loop join." },
        { answer: 2, why: "Those are the matches. 5 is also compared with 1, which is in the same bucket." },
      ],
    },
    {
      id: "hash-build",
      type: "mcq",
      difficulty: "medium",
      text: "Which table should be put into the buckets?",
      options: [
        { id: "a", text: "The smaller one, because the buckets have to fit in memory" },
        { id: "b", text: "The larger one, because it has more rows to sort" },
        { id: "c", text: "The one with the larger keys" },
        { id: "d", text: "Both of them" },
      ],
      correct: "a",
      hints: ["What happens if the buckets do not fit in memory?"],
      explanation: "The other table is only read once, row by row, and need not be kept in memory.",
      mistakes: [
        { answer: "b", why: "Then more memory is needed, and nothing is gained." },
        { answer: "c", why: "The size of the keys does not matter to the hash function." },
        { answer: "d", why: "One is enough. The rows of the other only look into the buckets." },
      ],
    },
    {
      id: "hash-same-bucket",
      type: "boolean",
      difficulty: "easy",
      text: "Two rows in the same bucket always have the same key.",
      correct: false,
      hints: ["Where do 1 and 5 go with key mod 4?"],
      explanation: "1 and 5 both have remainder 1. That is why the keys still have to be compared.",
      mistakes: [{ answer: true, why: "Equal keys share a bucket, but so can different ones, such as 1 and 5." }],
    },
  ]),
  ...bank("joins", "merge-join", [
    {
      id: "merge-result",
      type: "sequence",
      asks: "steps",
      difficulty: "hard",
      text: "A sort-merge join joins the left keys 4, 2, 2, 7 with the right keys 2, 7, 2, 9. List the key of each row in the result, in order.",
      correct: [2, 2, 2, 2, 7],
      hints: ["Sorted, the keys are 2, 2, 4, 7 and 2, 2, 7, 9.", "Each left 2 pairs with each right 2."],
      explanation: "Key 2 gives 2 × 2 = 4 rows, and key 7 gives one.",
      mistakes: [
        { answer: [2, 7], why: "Those are the matching keys. Repeated rows give several results." },
        { answer: [2, 2, 7], why: "That happens if both pointers move after a match. Each left 2 has to meet both right 2s." },
      ],
    },
    {
      id: "merge-move",
      type: "mcq",
      difficulty: "easy",
      text: "The left pointer is at 3 and the right pointer is at 5. What happens next?",
      options: [
        { id: "a", text: "The right pointer moves" },
        { id: "b", text: "Both pointers move" },
        { id: "c", text: "The rows are joined" },
        { id: "d", text: "The left pointer moves" },
      ],
      correct: "d",
      hints: ["Can 3 still find a match further on in the right table?"],
      explanation: "The right table is sorted, so everything from here on is at least 5. 3 has no match.",
      mistakes: [
        { answer: "a", why: "5 may still match a later left row, so it has to stay." },
        { answer: "b", why: "5 may still match a later left row, so only the left pointer moves." },
        { answer: "c", why: "3 and 5 are not equal." },
      ],
    },
    {
      id: "merge-sorted",
      type: "boolean",
      difficulty: "easy",
      text: "A sort-merge join is especially cheap if both tables are already sorted by the join key.",
      correct: true,
      hints: ["Which part of the method costs the most?"],
      explanation: "Then the sorting falls away, and only one pass through each table is left.",
      mistakes: [{ answer: false, why: "Sorting is the expensive part, and here it is not needed." }],
    },
    {
      id: "merge-choice",
      type: "mcq",
      difficulty: "hard",
      text: "Two large tables are joined on equal keys. Both can be read in key order from an index, and the result must be sorted by the key. Which join fits best?",
      options: [
        { id: "a", text: "Nested loop join without an index" },
        { id: "b", text: "Hash join, then sort the result" },
        { id: "c", text: "Sort-merge join" },
        { id: "d", text: "They all cost the same" },
      ],
      correct: "c",
      hints: ["Which method uses the existing order and keeps it?"],
      explanation: "The input is sorted already, and the result comes out in the right order.",
      mistakes: [
        { answer: "a", why: "For large tables, comparing every pair is far too slow." },
        { answer: "b", why: "It works, but it throws away the existing order and has to sort afterwards." },
        { answer: "d", why: "Without the existing order it would be close. Here one method saves all the sorting." },
      ],
    },
  ]),
];
