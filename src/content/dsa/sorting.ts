import type { Lesson } from "@/types/lesson";

export const SORTING_LESSON: Lesson = {
  topicId: "sorting",
  subjectId: "dsa",
  title: "Sorting algorithms",
  description: "Four ways to put an array in order, and what each one costs.",
  objectives: [
    "Trace each algorithm by hand on a small array",
    "Predict the outcome of the next comparison",
    "Explain why comparison counts differ between inputs",
    "Choose a suitable algorithm for a given input",
  ],
  prerequisites: ["Arrays and indices", "Loops", "Basic Big O notation"],
  visualization: "sorting",
  requiredAccuracy: 0.7,
  variants: [
    {
      id: "bubble",
      title: "Bubble sort",
      idea: "Compare neighbours and swap any pair that is out of order.",
      theory: [
        "One pass walks from left to right, comparing each value with the one next to it. If the left value is greater, the two swap. The largest value keeps winning, so by the end of the pass it has reached the last index.",
        "The next pass can ignore that last index, because its value is final. Each pass finishes at least one more value from the right.",
        "If a whole pass makes no swaps, every neighbouring pair is in order, so the array is sorted and the algorithm stops.",
      ],
      example: {
        input: [5, 1, 4, 2],
        steps: [
          "Pass 1: 5 swaps with 1, 4 and 2, giving [1, 4, 2, 5]. 5 is final.",
          "Pass 2: 1 and 4 stay, then 4 swaps with 2, giving [1, 2, 4, 5]. 4 is final.",
          "Pass 3: 1 and 2 stay. There were no swaps, so stop.",
        ],
      },
      complexity: { best: "O(n)", average: "O(n²)", worst: "O(n²)", memory: "O(1)", stable: true },
      commonMistakes: [
        "Stopping as soon as one comparison needs no swap. The whole pass must have no swaps.",
        "Letting j run to the last index, so that j+1 falls outside the array.",
        "Swapping equal values, which makes the sort unstable.",
      ],
      summary: "Simple, stable, and quick to notice a sorted array, but slow on most others.",
      references: [
        "D. E. Knuth, The Art of Computer Programming, vol. 3: Sorting and Searching, 2nd ed., Addison-Wesley, 1998, section 5.2.2.",
      ],
    },
    {
      id: "selection",
      title: "Selection sort",
      idea: "Find the smallest remaining value and swap it into the next position.",
      theory: [
        "The array has a finished part on the left and an unsorted part on the right. Each pass scans the unsorted part and remembers the index of the smallest value seen so far.",
        "When the scan ends, that value swaps into the first unsorted position. It is final, because everything smaller has already been placed.",
        "The scan cannot stop early, since the smallest value might be last. The number of comparisons is therefore always n(n - 1) / 2. The number of swaps is at most n - 1.",
      ],
      example: {
        input: [5, 1, 4, 2],
        steps: [
          "Pass 1: the minimum is 1. Swap it with 5, giving [1, 5, 4, 2].",
          "Pass 2: the minimum of 5, 4, 2 is 2. Swap it with 5, giving [1, 2, 4, 5].",
          "Pass 3: the minimum of 4, 5 is 4, which is already in place.",
        ],
      },
      complexity: { best: "O(n²)", average: "O(n²)", worst: "O(n²)", memory: "O(1)", stable: false },
      commonMistakes: [
        "Swapping whenever a smaller value appears, instead of once at the end of the scan.",
        "Storing the minimum value but losing its index, which the swap needs.",
        "Expecting it to be faster on sorted input.",
      ],
      summary: "Always the same number of comparisons, and very few swaps. Useful when writing is expensive.",
      references: [
        "D. E. Knuth, The Art of Computer Programming, vol. 3: Sorting and Searching, 2nd ed., Addison-Wesley, 1998, section 5.2.3.",
      ],
    },
    {
      id: "insertion",
      title: "Insertion sort",
      idea: "Take the next value and slide it into place among those already in order.",
      theory: [
        "The left part of the array is kept in order. Each pass lifts out the next value, called the key, which leaves a gap.",
        "Values greater than the key shift right one at a time, and the gap moves left. When the value on the left is not greater than the key, the key drops into the gap.",
        "Values in the left part are in order, but they are not final. A smaller key can still arrive and push them along.",
      ],
      example: {
        input: [5, 1, 4, 2],
        steps: [
          "Pass 1: the key is 1. Shift 5, giving [1, 5, 4, 2].",
          "Pass 2: the key is 4. Shift 5, then stop at 1, giving [1, 4, 5, 2].",
          "Pass 3: the key is 2. Shift 5 and 4, then stop at 1, giving [1, 2, 4, 5].",
        ],
      },
      complexity: { best: "O(n)", average: "O(n²)", worst: "O(n²)", memory: "O(1)", stable: true },
      commonMistakes: [
        "Overwriting the key by shifting before saving it.",
        "Testing a[j] before checking that j ≥ 0.",
        "Treating the ordered part as final before the last pass.",
      ],
      summary: "A good choice for small or nearly sorted arrays. The work depends on how far each value travels.",
      references: [
        "T. H. Cormen, C. E. Leiserson, R. L. Rivest and C. Stein, Introduction to Algorithms, 4th ed., MIT Press, 2022, section 2.1.",
        "D. E. Knuth, The Art of Computer Programming, vol. 3: Sorting and Searching, 2nd ed., Addison-Wesley, 1998, section 5.2.1.",
      ],
    },
    {
      id: "merge",
      title: "Merge sort",
      idea: "Split the array in half, sort each half, then merge them.",
      theory: [
        "Splitting continues until each piece has one value, which is already sorted. All the ordering happens on the way back up, when pieces are merged.",
        "To merge two sorted halves, compare only their front values. The smaller one goes into a buffer. When one half runs out, the rest of the other follows without any comparisons.",
        "The array can be halved about log₂ n times, and merging handles all n values at each level, which gives O(n log n). The cost is a buffer as large as the array.",
      ],
      example: {
        input: [5, 1, 4, 2],
        steps: [
          "Split into [5, 1] and [4, 2], then into single values.",
          "Merge 5 and 1 into [1, 5], and 4 and 2 into [2, 4].",
          "Merge [1, 5] and [2, 4]: take 1, 2, 4, then 5, giving [1, 2, 4, 5].",
        ],
      },
      complexity: { best: "O(n log n)", average: "O(n log n)", worst: "O(n log n)", memory: "O(n)", stable: true },
      commonMistakes: [
        "Forgetting to copy what remains after one half runs out.",
        "Taking the right value on a tie, which makes the sort unstable.",
        "Forgetting to copy the buffer back into the array.",
      ],
      summary: "Dependable O(n log n) on every input, in exchange for extra memory.",
      references: [
        "T. H. Cormen, C. E. Leiserson, R. L. Rivest and C. Stein, Introduction to Algorithms, 4th ed., MIT Press, 2022, section 2.3.",
        "D. E. Knuth, The Art of Computer Programming, vol. 3: Sorting and Searching, 2nd ed., Addison-Wesley, 1998, section 5.2.4.",
      ],
    },
  ],
};
