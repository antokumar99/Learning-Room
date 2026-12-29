import type { Lesson } from "@/types/lesson";

export const SEARCHING_LESSON: Lesson = {
  topicId: "searching",
  subjectId: "dsa",
  title: "Binary search",
  description: "Find a value by halving what is left, and see what sorted order buys you.",
  objectives: [
    "Trace lo, mid and hi by hand",
    "Say why binary search needs sorted values",
    "Work out how many checks a search needs",
    "Find the first of several equal values",
  ],
  prerequisites: ["Arrays and indices", "While loops", "What sorted order means"],
  visualization: "searching",
  requiredAccuracy: 0.7,
  variants: [
    {
      id: "linear",
      title: "Linear search",
      idea: "Check each value in turn until you find the target or run out.",
      theory: [
        "Start at index 0 and compare each value with the target. If they match, return the index. If the end is reached without a match, the target is not there, and the answer is -1.",
        "Each check rules out only one index. For n values, that can take n checks.",
        "It asks nothing of the array. The values can be in any order, which makes it the right starting point for comparing other searches.",
      ],
      example: {
        input: [14, 3, 27, 8],
        steps: ["The target is 27. Index 0 holds 14, which is not a match.", "Index 1 holds 3, which is not a match.", "Index 2 holds 27. Return 2, after 3 checks."],
      },
      complexity: { best: "O(1)", average: "O(n)", worst: "O(n)", memory: "O(1)" },
      commonMistakes: [
        "Returning -1 inside the loop after the first value that does not match.",
        "Returning the value instead of its index.",
        "Mixing up the index with the number of checks. Finding a match at index 2 takes 3 checks.",
      ],
      summary: "Works on any array, one value at a time. Best for short or unsorted data that is searched rarely.",
      references: [
        "D. E. Knuth, The Art of Computer Programming, vol. 3: Sorting and Searching, 2nd ed., Addison-Wesley, 1998, section 6.1.",
      ],
    },
    {
      id: "binary",
      title: "Binary search",
      idea: "Check the middle value, then throw away the half that cannot hold the target.",
      theory: [
        "The values must be sorted. Two markers, lo and hi, hold the ends of the part that could still contain the target.",
        "Compare the middle value with the target. If it is too small, everything to its left is too small as well, so lo moves to mid + 1. If it is too large, hi moves to mid - 1.",
        "Each check removes at least half of what is left. A million values need at most 20 checks. If lo passes hi, nothing is left and the answer is -1.",
      ],
      example: {
        input: [3, 8, 12, 17, 23, 31, 40],
        steps: [
          "The target is 23. lo is 0 and hi is 6, so mid is 3. 17 is too small, so lo becomes 4.",
          "Now mid is floor((4 + 6) / 2) = 5. 31 is too large, so hi becomes 4.",
          "Now mid is 4, which holds 23. Return 4, after 3 checks.",
        ],
      },
      complexity: { best: "O(1)", average: "O(log n)", worst: "O(log n)", memory: "O(1)" },
      commonMistakes: [
        "Using it on values that are not sorted. It can miss a target that is there.",
        "Setting lo to mid instead of mid + 1, which can loop forever.",
        "Writing the loop as lo < hi, which skips the check when one index is left.",
        "Letting lo + hi overflow in languages with fixed-size integers. Use lo + (hi - lo) / 2.",
      ],
      summary: "Halves the search with every check, provided the values are sorted.",
      references: [
        "D. E. Knuth, The Art of Computer Programming, vol. 3: Sorting and Searching, 2nd ed., Addison-Wesley, 1998, section 6.2.1.",
      ],
    },
    {
      id: "lower",
      title: "First match (lower bound)",
      idea: "When values repeat, keep halving until only the first match can be left.",
      theory: [
        "Ordinary binary search stops at any match. If the target appears several times, that may not be the first one.",
        "Lower bound looks for the first value that is not less than the target. When the middle value is less, lo moves past it. Otherwise that index might be the answer, so hi moves onto it and the search continues to the left.",
        "hi starts at n, one past the end, because every value might be less than the target. The loop ends when lo and hi meet, and one last check tells you whether the target is really there.",
      ],
      example: {
        input: [2, 5, 5, 5, 9],
        steps: [
          "The target is 5. lo is 0 and hi is 5, so mid is 2. 5 is not less than 5, so hi becomes 2.",
          "mid is 1. That is also 5, so hi becomes 1.",
          "mid is 0. 2 is less than 5, so lo becomes 1. lo and hi meet, and index 1 is the first 5.",
        ],
      },
      complexity: { best: "O(log n)", average: "O(log n)", worst: "O(log n)", memory: "O(1)" },
      commonMistakes: [
        "Returning as soon as a match is found.",
        "Setting hi to mid - 1, which can throw away the answer.",
        "Reading a[lo] without checking that lo is less than n.",
      ],
      summary: "Finds the first of several equal values. Also gives the position where a missing value would be inserted.",
      references: [
        "D. E. Knuth, The Art of Computer Programming, vol. 3: Sorting and Searching, 2nd ed., Addison-Wesley, 1998, section 6.2.1.",
      ],
    },
  ],
};
