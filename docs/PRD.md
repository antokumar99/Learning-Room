# CSE Learning Room: product requirements, first release

## Users and problem
University CSE students, including beginners, who can read an algorithm's code but cannot say what it
does to a given input. Existing videos cannot be paused on *their* input, and quizzes rarely explain a
wrong answer.

The first release focuses on **understanding concepts**, with practice that also suits exam preparation.
Coding practice is out of scope.

## Scope
Subject: Data Structures and Algorithms. Topic: Sorting (bubble, selection, insertion, merge).
Second topic, added later: Binary search (linear, binary, first match).
Other DSA topics are listed as planned.

## Learning flow
| Stage | What the student does |
|---|---|
| Learn | Reads the idea, pseudocode, worked example, costs and common mistakes |
| Explore | Runs the algorithm on their own array; plays, steps, predicts outcomes |
| Practice | Answers bank questions and generated tracing questions |
| Check | Gets immediate deterministic marking, with feedback on the specific mistake |
| Review | Sees the summary, their mistakes, and what to do next |

Check happens inside Practice, not on a separate screen.

## Screens
```
Home ─► Subjects ─► Subject overview ─► Learning room (Learn | Explore | Practice | Review)
  └──────────────► Progress ───────────────────┘ (recommendations link to an exact tab)
```
Learning room, wide screen (stacks in this order on a phone):
```
┌ top bar: navigation, theme ───────────────────────────┐
├ topic title · algorithm picker · stage tabs ──────────┤
│ input editor, presets                                 │
├ canvas (bars, held values) ───────┬ pseudocode ───────┤
│ step explanation / prediction     │ counters          │
│ playback controls, timeline       │ colour key        │
└───────────────────────────────────┴───────────────────┘
```

## Acceptance criteria
1. Open DSA, then the Sorting topic.
2. Read an explanation of each algorithm.
3. Enter an array (0 to 12 integers, -99 to 99), or generate one.
4. Play, pause, step forward and back, reset, change speed.
5. See comparisons, swaps, writes and sorted elements, with a sentence for every step.
6. Answer multiple choice, true/false, numeric, short text and tracing questions.
7. Get accurate marking, progressive hints and an explanation.
8. See saved attempts and progress after closing the browser.

## Accounts
Accounts are optional. MongoDB holds `user`, `session` and `account` (Better Auth), plus `progress` and `attempts`.
- A guest's progress stays in the browser. After signing in, the student chooses whether to add it to the account.
- Answers given offline are kept and uploaded when the connection returns.
- A forgotten password is reset through an emailed link. It works once, for one hour, and signs out every device.
- Signing out removes the student's progress from that browser, for shared computers.

## Completion rule
An algorithm is complete when it has been read, one simulation has been run to the end, and at least 70%
of its bank questions have a correct latest attempt. The topic is complete when all four are.

## Deferred, and why
- **Email verification.** An email address is not proven to belong to the student who signs up with it.
- **Content in the database.** Subjects, lessons and questions stay in code, where tests check the answers.
- **AI explanations and question drafts.** The plan places these after a reliable question bank.
- **3D.** Sorting is clearer in 2D. 3D is reserved for topics where depth carries meaning.
