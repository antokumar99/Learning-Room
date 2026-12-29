import type { Lesson } from "@/types/lesson";
import type { Question } from "@/types/question";
import { bank } from "../question-bank";
import { clrs } from "./references";

export const GRAPHS_LESSON: Lesson = {
  topicId: "graphs",
  subjectId: "dsa",
  title: "Graph traversal",
  description: "Two ways to visit everything you can reach: level by level, or branch by branch.",
  objectives: [
    "Trace breadth-first and depth-first search on a small graph",
    "Explain why visited nodes have to be marked",
    "Choose the right search for shortest paths",
  ],
  prerequisites: ["Stack and queue", "Recursion"],
  visualization: "structure",
  requiredAccuracy: 0.7,
  variants: [
    {
      id: "bfs",
      title: "Breadth-first search",
      idea: "Visit everything one step away, then everything two steps away, and so on.",
      theory: [
        "A graph is a set of nodes joined by edges. Unlike a tree, it can contain cycles, and parts of it may not be connected at all.",
        "Breadth-first search keeps a queue. It takes the node at the front, visits it, and adds all its new neighbours to the back. Nodes that are closer to the start always leave the queue first.",
        "Each node is marked as soon as it joins the queue. Without marks, a cycle would send the search round forever, and a node could join several times.",
        "Because it works outwards level by level, the first path found to any node uses the fewest edges.",
      ],
      example: {
        input: "1-2, 1-3, 2-4, 3-4, starting at 1",
        steps: ["Visit 1. Its neighbours 2 and 3 join the queue.", "Visit 2. Its neighbour 4 joins. 1 is already marked.", "Visit 3. Its neighbours are both marked. Then visit 4. The order is 1, 2, 3, 4."],
      },
      complexity: { best: "O(V + E)", average: "O(V + E)", worst: "O(V + E)", memory: "O(V)" },
      commonMistakes: [
        "Marking a node when it leaves the queue. It may then join more than once.",
        "Using a stack by mistake, which changes the order completely.",
        "Assuming that every node will be reached.",
      ],
      summary: "A queue and marks. Finds the shortest path when every edge counts the same.",
      references: [clrs("section 20.2")],
    },
    {
      id: "dfs",
      title: "Depth-first search",
      idea: "Follow one branch to its end, then go back and try the next.",
      theory: [
        "Depth-first search visits a node and at once moves on to its first unvisited neighbour. It goes back only when a node has no unvisited neighbours left.",
        "Written as a function that calls itself, it needs no queue. The open calls remember the way back. They form a stack, and an explicit stack can be used instead.",
        "Visited nodes are marked here too, for the same reason: a cycle would otherwise never end.",
        "The path it finds to a node can be much longer than necessary. In return, it is a natural fit for finding cycles, for mazes, and for putting tasks in a workable order.",
      ],
      example: {
        input: "1-2, 1-3, 2-4, 3-4, starting at 1",
        steps: ["Visit 1, then go to its smallest neighbour, 2.", "From 2 go to 4, and from 4 to 3.", "3 has no unvisited neighbours, so go back all the way. The order is 1, 2, 4, 3."],
      },
      complexity: { best: "O(V + E)", average: "O(V + E)", worst: "O(V + E)", memory: "O(V)" },
      commonMistakes: [
        "Not marking nodes, so that a cycle never ends.",
        "Expecting the first path found to be the shortest.",
        "Running out of call stack on very deep graphs. Use an explicit stack there.",
      ],
      summary: "Recursion or a stack, and marks. Goes deep first and backs up when stuck.",
      references: [clrs("section 20.3")],
    },
  ],
};

export const GRAPHS_QUESTIONS: readonly Question[] = [
  ...bank("graphs", "bfs", [
    {
      id: "bfs-order",
      type: "sequence",
      difficulty: "medium",
      text: "A graph has the edges 1-2, 1-3, 2-4, 3-5, 4-5. In which order does breadth-first search visit the nodes from 1? Neighbours are taken smallest first.",
      correct: [1, 2, 3, 4, 5],
      hints: ["From 1, both 2 and 3 join the queue."],
      explanation: "2 and 3 are one edge from 1. 4 and 5 are two edges away, and 4 joined the queue first.",
      mistakes: [{ answer: [1, 2, 4, 5, 3], why: "That is depth-first order. 3 joined the queue before 4, so it is visited first." }],
    },
    {
      id: "bfs-structure",
      type: "mcq",
      difficulty: "easy",
      text: "Which structure does breadth-first search use to remember the nodes that are waiting?",
      options: [
        { id: "a", text: "A queue" },
        { id: "b", text: "A stack" },
        { id: "c", text: "A binary search tree" },
        { id: "d", text: "A sorted array" },
      ],
      correct: "a",
      hints: ["The node that has waited longest comes next."],
      explanation: "First in, first out keeps nearer nodes ahead of farther ones.",
      mistakes: [
        { answer: "b", why: "A stack would take the newest node first, which goes deep instead of wide." },
        { answer: "c", why: "The order of waiting matters here, not the size of the values." },
        { answer: "d", why: "Nodes are taken by when they joined, not by their number." },
      ],
    },
    {
      id: "bfs-shortest",
      type: "boolean",
      difficulty: "medium",
      text: "In a graph where every edge counts the same, breadth-first search finds a path with the fewest edges to every node it reaches.",
      correct: true,
      hints: ["In which order are the levels visited?"],
      explanation: "All nodes at distance d are reached before any node at distance d + 1.",
      mistakes: [{ answer: false, why: "It works outwards level by level, so no shorter path can turn up later." }],
    },
    {
      id: "bfs-marking",
      type: "mcq",
      difficulty: "hard",
      text: "What goes wrong if a node is marked only when it leaves the queue?",
      options: [
        { id: "a", text: "Some nodes are never reached" },
        { id: "b", text: "The search becomes depth-first" },
        { id: "c", text: "Nothing at all" },
        { id: "d", text: "The same node can join the queue several times" },
      ],
      correct: "d",
      hints: ["Try 1-2, 1-3, 2-4, 3-4. When does 4 join?"],
      explanation: "2 and 3 both see 4 before it is marked, so it joins twice.",
      mistakes: [
        { answer: "a", why: "Every reachable node still joins. The trouble is that some join too often." },
        { answer: "b", why: "The queue still decides the order." },
        { answer: "c", why: "The order may look right, but work is repeated and the queue can grow large." },
      ],
    },
  ]),
  ...bank("graphs", "dfs", [
    {
      id: "dfs-order",
      type: "sequence",
      difficulty: "medium",
      text: "A graph has the edges 1-2, 1-3, 2-4, 3-5, 4-5. In which order does depth-first search visit the nodes from 1? Neighbours are taken smallest first.",
      correct: [1, 2, 4, 5, 3],
      hints: ["From 1 go to 2, and keep going from there."],
      explanation: "The search goes 1, 2, 4, 5, and reaches 3 from 5 before it ever returns to 1.",
      mistakes: [
        { answer: [1, 2, 3, 4, 5], why: "That is breadth-first order. After 2, depth-first goes on to 4." },
        { answer: [1, 2, 4, 3, 5], why: "4 is joined to 5, not to 3, so 5 comes next." },
      ],
    },
    {
      id: "dfs-back",
      type: "mcq",
      difficulty: "easy",
      text: "When does depth-first search go back to the previous node?",
      options: [
        { id: "a", text: "After every visit" },
        { id: "b", text: "When the current node has no unvisited neighbours" },
        { id: "c", text: "When it reaches a node with a smaller number" },
        { id: "d", text: "When all nodes at the same distance are visited" },
      ],
      correct: "b",
      hints: ["What would it do as long as there is somewhere new to go?"],
      explanation: "It always goes deeper if it can, and backs up only when it is stuck.",
      mistakes: [
        { answer: "a", why: "It goes on to a neighbour first, if there is a new one." },
        { answer: "c", why: "The numbers only decide which neighbour is tried first." },
        { answer: "d", why: "That describes breadth-first search." },
      ],
    },
    {
      id: "dfs-components",
      type: "numeric",
      difficulty: "medium",
      text: "A graph has the edges 1-2, 2-3, 4-5. How many nodes does depth-first search visit when it starts at 1?",
      correct: 3,
      hints: ["Is there any path from 1 to 4?"],
      explanation: "1, 2 and 3 can be reached. 4 and 5 are not connected to them.",
      mistakes: [
        { answer: 5, why: "4 and 5 have no path from 1, so they are never reached." },
        { answer: 2, why: "3 is a neighbour of 2, so it is reached as well." },
      ],
    },
    {
      id: "dfs-marks",
      type: "boolean",
      difficulty: "easy",
      text: "Without marking visited nodes, depth-first search could run forever on a graph with a cycle.",
      correct: true,
      hints: ["Follow 1-2, 2-3, 3-1 without marks."],
      explanation: "It would follow the cycle round and round, because every node would always look new.",
      mistakes: [{ answer: false, why: "Try 1-2, 2-3, 3-1. Without marks there is always another neighbour to go to." }],
    },
  ]),
];
