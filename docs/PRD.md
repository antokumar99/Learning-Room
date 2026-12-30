# CSE Learning Room: product requirements, first release

## Users and problem
University CSE students, including beginners, who can read an algorithm's code but cannot say what it
does to a given input. Existing videos cannot be paused on *their* input, and quizzes rarely explain a
wrong answer.

The first release focuses on **understanding concepts**, with practice that also suits exam preparation.
Coding practice is out of scope.

## Scope
Subject: Data Structures and Algorithms, complete with seven topics and 21 lessons: arrays, binary search, sorting,
stack and queue, linked lists, binary search trees and graph traversal.
Subject: Operating Systems, complete with five topics and 16 lessons: CPU scheduling, deadlock, address translation,
page replacement and disk scheduling.
Subject: Database Systems, started with indexing and joins (7 lessons). Transactions, concurrency control and
normalization are listed as planned.
Other subjects follow the same pattern and are not started.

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

## Dashboard
Works for guests too, from the progress in their browser. Shows the next step, totals, topics, activity and questions to
revise. Signed-in students also see assignments and announcements.

## Administration
Roles are student and administrator. Administrators can:
- see class totals, stage counts per algorithm, students who may need help, and how each question performs
- find accounts, read a student's record, suspend, restore, sign out, appoint or delete
- set assignments for every student, and post announcements
- export students and assignment results as CSV
- read problem reports and page errors, and mark them as resolved

Rules:
- The server checks the role on every page and request, against the database.
- Administrators cannot suspend, demote or delete themselves, so one always remains.
- Deleting an account removes its progress and answers. The admin log keeps the email address and who deleted it.
- An assignment is on time if it was complete at the deadline, whatever later answers say. The time comes from the
  student's device, because offline work is uploaded later, so it can be wrong.

## Completion rule
A lesson is complete when it has been read, one simulation has been run to the end, and at least 70%
of its bank questions have a correct latest attempt. A topic is complete when all its lessons are.

## Deferred, and why
- **Classes and groups.** Every assignment goes to every student. Needed once more than one course uses the site.
- **Editing lessons in the admin panel.** See "Content in the database" below.
- **Email verification.** An email address is not proven to belong to the student who signs up with it.
- **Content in the database.** Subjects, lessons and questions stay in code, where tests check the answers.
- **AI explanations and question drafts.** The plan places these after a reliable question bank.
- **3D.** Every topic so far is flat by nature, and depth would hide values behind each other. 3D is reserved for topics
  where depth carries meaning, such as layers of a network or a memory hierarchy.
