import type { Draft } from "../question-draft";
import { distinct, pickInt } from "../simulator";
import { INDEX_SIMULATORS, MAX_KEYS, ROWS_PER_PAGE, insertBTree, leavesOf, rangeBTree, scanTable, searchBTree, buildBTree } from "./indexing";
import { BUCKETS, JOIN_SIMULATORS, hash, hashJoin, mergeJoin, nestedLoopJoin, randomKeys } from "./joins";

type Random = () => number;
type DbId = keyof (typeof INDEX_SIMULATORS & typeof JOIN_SIMULATORS);
const last = <T>(list: readonly T[]) => list[list.length - 1]!;
const leafText = (tree: Parameters<typeof leavesOf>[0]) => leavesOf(tree).map((l) => `[${l.keys.join(", ")}]`).join(" ");
const RULES = `Each page holds at most ${MAX_KEYS} keys. A page with ${MAX_KEYS + 1} splits after its second key.`;

export const DB_DRAFTS: Record<DbId, (r: Random) => Draft> = {
  "table-scan": (r) => {
    const rows = distinct(r, pickInt(r, 12, 20), 1, 99);
    const at = pickInt(r, ROWS_PER_PAGE, rows.length - 1);
    const { read, pages } = last(scanTable({ rows, target: rows[at]! }));
    return {
      type: "numeric", difficulty: "easy",
      text: `A table stores its rows in this order: ${rows.join(", ")}. ${ROWS_PER_PAGE} rows fit on a page. How many pages does a table scan read to find row ${rows[at]}?`,
      correct: read,
      hints: [`Mark off the rows in groups of ${ROWS_PER_PAGE}.`],
      explanation: `Row ${rows[at]} is at place ${at + 1}, which is on page ${read}.`,
      mistakes: [
        { answer: at + 1, why: "That is how many rows are looked at. The disk is read a page at a time." },
        { answer: pages.length, why: "The scan stops at the page with the row. It does not read the rest." },
        { answer: read - 1, why: "Count the page that holds the row as well." },
      ],
    };
  },
  "btree-search": (r) => {
    const keys = distinct(r, pickInt(r, 8, 11), 1, 99);
    const target = keys[pickInt(r, 0, keys.length - 1)]!;
    const tree = buildBTree(keys);
    const { path } = last(searchBTree({ keys, target }));
    const root = tree.nodes[tree.root]!.keys;
    const child = root.filter((k) => k <= target).length + 1;
    return {
      type: "numeric", difficulty: "medium",
      text: `The root of a B+ tree holds the keys ${root.join(" and ")}. Its links are numbered from 1, from left to right. Which link does a search for ${target} follow?`,
      correct: child,
      hints: ["The first link is for everything below the first key.", "A key equal to a separator is found on its right."],
      explanation: `${target} is ${child === 1 ? `below ${root[0]}` : `not less than ${root[child - 2]}${child <= root.length ? `, but below ${root[child - 1]}` : ""}`}, so it is link ${child}. The whole search reads ${path.length} pages.`,
      mistakes: [
        ...(root.includes(target) ? [{ answer: child - 1, why: "A key equal to the separator goes to the right of it, not to the left." }] : []),
        ...(child > 1 ? [{ answer: 1, why: `The first link is only for keys below ${root[0]}.` }] : []),
      ],
    };
  },
  "btree-insert": (r) => {
    for (;;) {
      const all = distinct(r, 6, 1, 99);
      const keys = all.slice(0, 5);
      const target = all[5]!;
      const before = buildBTree(keys);
      const after = last(insertBTree({ keys, target }));
      const full = leavesOf(before).find((l) => l.keys.length === MAX_KEYS);
      if (!full || leavesOf(after).length === leavesOf(before).length) continue;
      const four = [...full.keys, target].sort((a, b) => a - b);
      return {
        type: "numeric", difficulty: "hard",
        text: `The leaves of a B+ tree are ${leafText(before)}. ${target} is inserted. ${RULES} Which key is copied into the page above?`,
        correct: four[2]!,
        hints: [`${target} belongs in the leaf [${full.keys.join(", ")}].`, "The first key of the new right-hand page is copied up."],
        explanation: `The leaf would hold ${four.join(", ")}. It splits into [${four.slice(0, 2).join(", ")}] and [${four.slice(2).join(", ")}], and ${four[2]} is copied up.`,
        mistakes: [
          { answer: four[1]!, why: "That is the last key of the left page. The first key of the right page is the one that separates them." },
          { answer: target, why: "The new key is not always the one that goes up. Put the four keys in order first." },
          { answer: four[3]!, why: "The page splits in the middle, not at the end." },
        ],
      };
    }
  },
  "btree-range": (r) => {
    for (;;) {
      const keys = distinct(r, pickInt(r, 7, 10), 1, 99);
      const [from, to] = distinct(r, 2, 1, 99).sort((a, b) => a - b) as [number, number];
      const frames = rangeBTree({ keys, from, to });
      const { output } = last(frames);
      if (output.length < 2) continue;
      return {
        type: "sequence", asks: "steps", difficulty: "easy",
        text: `The leaves of a B+ tree are ${leafText(buildBTree(keys))}. Which keys does a range query from ${from} to ${to} return, in order?`,
        correct: [...output],
        hints: [`Find the first key that is at least ${from}, then go right along the leaves.`],
        explanation: `The leaves are in order and linked, so the keys come out sorted: ${output.join(", ")}.`,
        mistakes: [{ answer: keys.filter((k) => k >= from && k <= to), why: "The keys are right, but the leaves give them in ascending order." }],
      };
    }
  },
  "nested-loop": (r) => {
    const [left, right] = [randomKeys(r, pickInt(r, 3, 5)), randomKeys(r, pickInt(r, 4, 7))];
    const end = last(nestedLoopJoin({ left, right }));
    return {
      type: "numeric", difficulty: "easy",
      text: `A nested loop join compares the keys ${left.join(", ")} with the keys ${right.join(", ")}. How many comparisons does it make?`,
      correct: end.comparisons,
      hints: ["Every left row is compared with every right row."],
      explanation: `${left.length} × ${right.length} = ${end.comparisons}. The result has ${end.output.length} ${end.output.length === 1 ? "row" : "rows"}.`,
      mistakes: [
        { answer: left.length + right.length, why: "Multiply the two sizes. Each left row goes through the whole right table." },
        { answer: end.output.length, why: "That is the number of rows in the result." },
      ],
    };
  },
  "hash-join": (r) => {
    const [left, right] = [distinct(r, 4, 1, 20), distinct(r, 5, 1, 20)];
    const end = last(hashJoin({ left, right }));
    return {
      type: "numeric", difficulty: "medium",
      text: `A hash join puts the left keys ${left.join(", ")} into ${BUCKETS} buckets by key mod ${BUCKETS}. Then the right keys ${right.join(", ")} each look in their bucket and are compared with every key there. How many comparisons are made?`,
      correct: end.comparisons,
      hints: [`First sort the left keys into buckets. ${left[0]} goes into bucket ${hash(left[0]!)}.`, "For each right key, count the keys in its bucket."],
      explanation: `${right.map((k) => `${k} looks in bucket ${hash(k)} (${left.filter((x) => hash(x) === hash(k)).length})`).join(", ")}. That adds up to ${end.comparisons}.`,
      mistakes: [
        { answer: left.length * right.length, why: "That is a nested loop join. Here each row looks in only one bucket." },
        { answer: end.output.length, why: "That counts only the matches. Different keys can share a bucket, and those are compared too." },
        { answer: right.length, why: "A bucket can hold several keys, or none." },
      ],
    };
  },
  "merge-join": (r) => {
    for (;;) {
      const [left, right] = [randomKeys(r, 4, 6), randomKeys(r, 4, 6)];
      const output = last(mergeJoin({ left, right })).output.map((o) => o[2]);
      if (output.length < 2 || output.length > 7) continue;
      return {
        type: "sequence", asks: "steps", difficulty: "medium",
        text: `A sort-merge join joins the left keys ${left.join(", ")} with the right keys ${right.join(", ")}. List the key of each row in the result, in order.`,
        correct: output,
        hints: ["Sort both lists first.", "If a key appears several times on both sides, every left row pairs with every right row."],
        explanation: `Sorted, the keys are ${[...left].sort((a, b) => a - b).join(", ")} and ${[...right].sort((a, b) => a - b).join(", ")}. The result has ${output.length} rows: ${output.join(", ")}.`,
        mistakes: [
          { answer: [...new Set(output)], why: "Those are the matching keys, each once. Repeated rows give several result rows." },
          { answer: last(nestedLoopJoin({ left, right })).output.map((o) => o[2]), why: "The rows are right, but a merge join returns them sorted by key." },
        ],
      };
    }
  },
};
