import type { Draft } from "../../question-draft";
import { ARRAY_SIMULATORS, ITEM_SIZE, START_ADDRESS, insertIntoArray, removeFromArray } from "./arrays";
import { GRAPH_SIMULATORS, breadthFirst, depthFirst, edgeText, randomGraph } from "./graphs";
import { LIST_SIMULATORS, insertIntoList, removeFromList, searchList } from "./linked-list";
import { distinct, pickInt } from "../../simulator";
import { LINE_SIMULATORS, runQueue, runStack, type Operation } from "./stack-queue";
import { TREE_SIMULATORS, insertIntoTree, removeFromTree, searchTree, traverseInOrder } from "./trees";

type Random = () => number;
type StructureId = keyof (typeof ARRAY_SIMULATORS & typeof LINE_SIMULATORS & typeof LIST_SIMULATORS & typeof TREE_SIMULATORS & typeof GRAPH_SIMULATORS);
const last = <T>(frames: readonly T[]): T => frames[frames.length - 1]!;
const show = (values: readonly number[]) => `[${values.join(", ")}]`;
const chain = (values: readonly number[]) => values.join(" → ");
const one = <T>(r: Random, list: readonly T[]) => list[pickInt(r, 0, list.length - 1)]!;

/** Between 6 and 9 operations that never overfill or underrun, and leave at least two values. */
function operations(r: Random): Operation[] {
  for (;;) {
    const out: Operation[] = [];
    let count = 0;
    const values = distinct(r, 9);
    const total = pickInt(r, 6, 9);
    for (let i = 0; i < total; i++) {
      const put = count === 0 || (count < 5 && r() < 0.6);
      out.push(put ? values[i]! : null);
      count += put ? 1 : -1;
    }
    if (count >= 2 && out.includes(null)) return out;
  }
}

export const DSA_DRAFTS: Record<StructureId, (r: Random) => Draft> = {
  "array-access": (r) => {
    const size = one(r, [2, 4, 8]);
    const start = pickInt(r, 5, 40) * 100;
    const index = pickInt(r, 2, 30);
    return {
      type: "numeric", difficulty: "easy",
      text: `An array starts at address ${start}. Each value takes ${size} bytes. What is the address of the value at index ${index}?`,
      correct: start + index * size,
      hints: ["address = start + index × size"],
      explanation: `${start} + ${index} × ${size} = ${start + index * size}. The simulation does the same with a start of ${START_ADDRESS} and ${ITEM_SIZE} bytes.`,
      mistakes: [
        { answer: start + (index - 1) * size, why: "Indices start at 0, so the value at index 1 is one step from the start, not zero." },
        { answer: start + index, why: `Each step is ${size} bytes, not 1.` },
      ],
    };
  },
  "array-insert": (r) => {
    const values = distinct(r, pickInt(r, 5, 9));
    const index = pickInt(r, 0, values.length - 1);
    const { moves } = last(insertIntoArray({ values, index, value: 99 }));
    return {
      type: "numeric", difficulty: "easy",
      text: `99 is inserted at index ${index} of ${show(values)}. How many values have to move?`,
      correct: moves,
      hints: [`Only values at index ${index} or later move.`],
      explanation: `The values at indices ${index} to ${values.length - 1} each move one place right. That is ${moves}.`,
      mistakes: [
        { answer: moves - 1, why: `The value at index ${index} has to move as well.` },
        { answer: index, why: "Those are the values before the gap. They stay where they are." },
      ],
    };
  },
  "array-remove": (r) => {
    const values = distinct(r, pickInt(r, 5, 9));
    const index = pickInt(r, 0, values.length - 2);
    const { moves } = last(removeFromArray({ values, index }));
    return {
      type: "numeric", difficulty: "easy",
      text: `The value at index ${index} is removed from ${show(values)}. How many values have to move?`,
      correct: moves,
      hints: [`Only values after index ${index} move.`],
      explanation: `The values at indices ${index + 1} to ${values.length - 1} each move one place left. That is ${moves}.`,
      mistakes: [
        { answer: moves + 1, why: "The removed value does not move. Count only the values after it." },
        { answer: index, why: "Those are the values before the gap. They stay where they are." },
      ],
    };
  },
  stack: (r) => {
    const ops = operations(r);
    const end = last(runStack(ops));
    const correct = end.slots[end.count - 1]!;
    return {
      type: "numeric", difficulty: "medium",
      text: `A stack starts empty. After ${ops.map((o) => (o === null ? "pop" : `push ${o}`)).join(", ")}, which value is on top?`,
      correct,
      hints: ["Write the stack down after every operation.", "pop always removes the value added most recently."],
      explanation: `From bottom to top the stack holds ${end.slots.slice(0, end.count).join(", ")}, so ${correct} is on top.`,
      mistakes: [
        { answer: end.slots[0]!, why: "That value is at the bottom." },
        { answer: ops.filter((o) => o !== null).at(-1)!, why: "That was pushed last, but it has been popped again." },
      ],
    };
  },
  queue: (r) => {
    const ops = operations(r);
    const end = last(runQueue(ops));
    const correct = end.slots[end.front]!;
    return {
      type: "numeric", difficulty: "medium",
      text: `A queue starts empty. After ${ops.map((o) => (o === null ? "dequeue" : `enqueue ${o}`)).join(", ")}, which value is at the front?`,
      correct,
      hints: ["dequeue always removes the value that has waited longest.", "Cross values off from the start of the list of enqueued values."],
      explanation: `${end.removed.join(", ")} came out first, in that order. ${correct} has now waited longest.`,
      mistakes: [
        { answer: ops.filter((o) => o !== null).at(-1)!, why: "That value joined last, so it is at the back." },
        { answer: end.removed.at(-1)!, why: "That value has already come out." },
      ],
    };
  },
  "list-search": (r) => {
    const values = distinct(r, pickInt(r, 4, 7));
    const index = pickInt(r, 1, values.length - 1);
    const target = values[index]!;
    const { visited } = last(searchList({ values, target }));
    return {
      type: "numeric", difficulty: "easy",
      text: `A linked list holds ${chain(values)}. How many nodes are visited to find ${target}, counting its own node?`,
      correct: visited,
      hints: ["A linked list has no shortcuts. Start at the head and follow each link."],
      explanation: `${target} is at position ${index}, so positions 0 to ${index} are visited. That is ${visited} nodes.`,
      mistakes: [
        { answer: 1, why: "That would need an index, as in an array. A list must be followed from the head." },
        { answer: visited - 1, why: "Count the node that holds the value too." },
      ],
    };
  },
  "list-insert": (r) => {
    const values = distinct(r, pickInt(r, 4, 7));
    const position = pickInt(r, 2, values.length);
    const { visited } = last(insertIntoList({ values, position, value: 99 }));
    return {
      type: "numeric", difficulty: "medium",
      text: `99 is inserted at position ${position} of the linked list ${chain(values)}. How many existing nodes are visited to reach the node before the gap, counting that node?`,
      correct: visited,
      hints: [`The node before the gap is at position ${position - 1}.`],
      explanation: `Positions 0 to ${position - 1} are visited. That is ${visited} nodes.`,
      mistakes: [
        { answer: position + 1, why: "The search stops one node before the gap." },
        { answer: position - 1, why: "Count the head as well." },
      ],
    };
  },
  "list-remove": (r) => {
    const values = distinct(r, pickInt(r, 4, 7));
    const index = pickInt(r, 1, values.length - 2);
    const frames = removeFromList({ values, target: values[index]! });
    const changed = frames.find((f) => f.relinked !== null)!;
    const correct = changed.nodes[changed.relinked!]!.value;
    return {
      type: "numeric", difficulty: "medium",
      text: `${values[index]} is removed from the linked list ${chain(values)}. Which node's link has to change? Enter its value.`,
      correct,
      hints: ["The removed node must be skipped. Which node points to it?"],
      explanation: `${correct} points to ${values[index]}, so its link is changed to point to ${values[index + 1]}.`,
      mistakes: [
        { answer: values[index]!, why: "That node is leaving the list. The link that leads to it has to change." },
        { answer: values[index + 1]!, why: "The node after it keeps its link." },
      ],
    };
  },
  "bst-search": (r) => {
    const values = distinct(r, pickInt(r, 6, 9), 1, 90);
    const longest = [...values].map((target) => last(searchTree({ values, target })).path).sort((a, b) => b.length - a.length);
    const path = [...one(r, longest.slice(0, 3))];
    const target = path.at(-1)!;
    return {
      type: "sequence", asks: "steps", difficulty: "medium",
      text: `A binary search tree is built by adding ${values.join(", ")} in that order. Which values are compared when searching for ${target}? List them in order.`,
      correct: path,
      hints: [`The first value added, ${values[0]}, is the root.`, "Go left when the target is smaller, and right when it is larger."],
      explanation: `The search goes ${chain(path)}.`,
      mistakes: [{ answer: values.slice(0, values.indexOf(target) + 1), why: "That is the order the values were added. A search only follows one path down." }],
    };
  },
  "bst-insert": (r) => {
    const [target, ...values] = distinct(r, pickInt(r, 6, 9), 1, 90) as [number, ...number[]];
    const { path } = last(insertIntoTree({ values, target }));
    const correct = path.at(-1)!;
    return {
      type: "numeric", difficulty: "medium",
      text: `A binary search tree is built by adding ${values.join(", ")} in that order. ${target} is added next. Which value is its parent?`,
      correct,
      hints: ["Start at the root and compare until you reach an empty place.", "The last value you compare with is the parent."],
      explanation: `${target} is compared with ${path.join(", ")}. There is no child on that side of ${correct}, so it goes there.`,
      mistakes: [
        { answer: values.at(-1)!, why: "That was added last, but the place depends on the values, not on the order alone." },
        { answer: values[0]!, why: "That is the root. It already has a child on that side, so keep going down." },
      ],
    };
  },
  "bst-remove": (r) => {
    for (;;) {
      const values = distinct(r, pickInt(r, 7, 9), 1, 90);
      const target = values[0]!;
      const larger = values.filter((v) => v > target);
      if (larger.length < 2 || larger.length === values.length - 1) continue;
      const end = last(removeFromTree({ values, target }));
      const correct = end.nodes[end.root!]!.value;
      return {
        type: "numeric", difficulty: "hard",
        text: `A binary search tree is built by adding ${values.join(", ")} in that order. The root, ${target}, is removed. Which value takes its place, using the smallest value on the right?`,
        correct,
        hints: ["Go right once, then left as far as you can."],
        explanation: `The values on the right are ${[...larger].sort((a, b) => a - b).join(", ")}. The smallest is ${correct}.`,
        mistakes: [
          { answer: larger[0]!, why: "That is the root's right child. A smaller value may lie to its left." },
          { answer: Math.max(...values.filter((v) => v < target)), why: "That is the largest value on the left. It would also work, but it is not the method asked for." },
        ],
      };
    }
  },
  "bst-inorder": (r) => {
    const values = distinct(r, pickInt(r, 5, 7), 1, 90);
    const { output } = last(traverseInOrder({ values }));
    return {
      type: "sequence", difficulty: "easy",
      text: `A binary search tree is built by adding ${values.join(", ")} in that order. In which order does an in-order traversal visit the values?`,
      correct: [...output],
      hints: ["Left side, then the node, then the right side.", "What do you notice about the order in a binary search tree?"],
      explanation: "Everything smaller comes before a node and everything larger after it, so the values come out sorted.",
      mistakes: [{ answer: values, why: "That is the order in which they were added." }],
    };
  },
  bfs: (r) => {
    const graph = randomGraph(r, 6);
    const [wide, deep] = [last(breadthFirst({ ...graph, start: 1 })).order, last(depthFirst({ ...graph, start: 1 })).order];
    return {
      type: "sequence", difficulty: "medium",
      text: `A graph has the edges ${edgeText(graph.edges)}. In which order does breadth-first search visit the nodes from 1? Neighbours are taken smallest first.`,
      correct: [...wide],
      hints: ["Keep a queue. New nodes join at the back.", `From 1, the neighbours ${graph.edges.filter((e) => e.includes(1)).map((e) => (e[0] === 1 ? e[1] : e[0])).sort((a, b) => a - b).join(", ")} are marked first.`],
      explanation: `The order is ${wide.join(", ")}: first the start, then nodes one edge away, then two, and so on.`,
      mistakes: [{ answer: [...deep], why: "That is depth-first order. Breadth-first finishes all neighbours of a node before going deeper." }],
    };
  },
  dfs: (r) => {
    const graph = randomGraph(r, 6);
    const [wide, deep] = [last(breadthFirst({ ...graph, start: 1 })).order, last(depthFirst({ ...graph, start: 1 })).order];
    return {
      type: "sequence", difficulty: "medium",
      text: `A graph has the edges ${edgeText(graph.edges)}. In which order does depth-first search visit the nodes from 1? Neighbours are taken smallest first.`,
      correct: [...deep],
      hints: ["Go to the smallest unvisited neighbour at once, and keep going.", "Go back only when a node has no unvisited neighbours."],
      explanation: `The order is ${deep.join(", ")}. Each branch is followed to its end before the next one starts.`,
      mistakes: [{ answer: [...wide], why: "That is breadth-first order. Depth-first follows one branch to its end first." }],
    };
  },
};
