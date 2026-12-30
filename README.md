# CSE Learning Room

Learn computer science by running it. **Data Structures and Algorithms** has seven topics:

- **Arrays:** access, insertion, removal
- **Binary search:** linear search, binary search, first match (lower bound)
- **Sorting:** bubble, selection, insertion and merge sort
- **Stack and queue**
- **Linked lists:** search, insertion, removal
- **Binary search trees:** search, insertion, removal, in-order traversal
- **Graph traversal:** breadth-first and depth-first search

**Operating Systems** has five:

- **CPU scheduling:** first come first served, shortest job first, shortest remaining time, round robin
- **Deadlock:** detection in a resource graph, the banker's algorithm
- **Address translation:** page table, TLB, two-level page table
- **Page replacement:** FIFO, LRU, optimal
- **Disk scheduling:** FCFS, SSTF, SCAN, C-SCAN

**Database Systems** has two so far:

- **Indexes and B+ trees:** table scan, search, insertion, range query
- **Join algorithms:** nested loop, hash, sort-merge

## Run it

Needs Node.js 22 or newer.

```
npm install
npm run dev
```

Open http://localhost:3000. Everything except accounts works without any setup.

## Turn on accounts

1. Copy `.env.example` to `.env.local` and fill in `BETTER_AUTH_SECRET`. Never commit `.env.local`.
2. Choose a database:
   - **On this computer:** run `npm run db:install` once (about 780 MB), then keep `npm run db` running in a
     second terminal. Data is kept in `.data/db`.
   - **MongoDB Atlas:** set `MONGODB_URI` to your connection string, and allow your IP address under Network Access.
     Then run `npm run db:check`.
3. For password reset emails, fill in the `SMTP_` settings and `EMAIL_FROM` from your email service. Until then,
   `npm run dev` prints those emails in its terminal, and a production server turns password reset off.
4. Restart `npm run dev`.

To make yourself an administrator, sign up in the app, then run this with your own address:

```
npm run admin -- name@example.com
```

Add `--remove` to take the role away. After that, administrators can appoint others under Admin > Accounts.
There is deliberately no "admin email" setting: sign-up does not prove who owns an address, so anyone could claim it.

## Put it online

These steps are for Vercel, which finds everything else out by itself.

1. In MongoDB Atlas, open Network Access and allow access from anywhere (`0.0.0.0/0`). Vercel has no fixed address, so
   the database password is what protects your data. Make it long and random.
2. Run `npm run host:env`. It writes `.env.vercel`, which Git ignores.
3. Import the GitHub repository on Vercel. Before deploying, import `.env.vercel` under Environment Variables, for
   **Production** only, so that test versions of the site never touch real accounts.
4. Deploy, then sign up on the live site and try a password reset.

Every push to `main` then updates the live site. `vercel.json` runs it in Mumbai, next to the database. Change `regions`
if your database is elsewhere.

On another host, set the variables from `.env.example`, with an `https` address for `BETTER_AUTH_URL`.
Sign-in limits are counted per IP address, so the host must pass the visitor's address in `x-forwarded-for`.

## Check it

```
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
```

`npm test` and `test:e2e` start their own throwaway database, so run `npm run db:install` once first.
`test:e2e` runs against the last build and uses your installed Chrome.

## How it fits together

| Folder | Job |
|---|---|
| `src/content` | Lessons and the question bank, as plain data |
| `src/modules/dsa/sorting`, `searching` | These two topics each have their own drawing and form |
| `src/modules/dsa/structures`, `src/modules/os`, `src/modules/db` | All other topics, one engine each |
| `src/modules/simulator.ts`, `simulators.ts` | The form and drawing those topics share, and the list of them |
| `src/modules/generators.ts` | Finds the practice question generator for a lesson part |
| `src/components/learning` | The learning room, and the simulator layout every topic shares |
| `src/modules/registry.tsx` | Connects a lesson to its simulation |
| `src/engine/simulation` | Frame format and playback, shared by any simulation |
| `src/engine/evaluation` | Marks answers with deterministic code |
| `src/lib/progress.ts` | Progress rules and recommendations |
| `src/lib/progress-store.ts` | Saves progress in the browser, then uploads it for signed-in students |
| `src/lib/assignments.ts` | Assignment status, worked out the same way for students and administrators |
| `src/lib/server` | Database, sign-in, progress storage, admin actions and figures |
| `src/app/api` | HTTP endpoints for sign-in, progress, notices and admin |
| `src/lib/report-error.ts` | Sends page errors to Admin > Reports |
| `src/app/admin` | Admin pages. Every one calls `requireAdmin()`, and so must any you add |

An algorithm runs once and returns a list of frames. Each frame is a full snapshot with a sentence describing
the step. Renderers only draw frames, so a 3D view could use the same ones.

Uploads carry a student's answer, never a verdict: the server marks every answer again before storing it.
Keep question ids and option texts stable, because saved answers refer to them.

## Add a question

Add it to the topic's file in `src/content/dsa`. For a numeric or tracing question, also add its computed answer to
that topic's test (`evaluation.test.ts` or `searching.test.ts`). The tests fail until the engine confirms the answer.

## Add a topic

1. In the subject's folder in `src/modules`, write functions that return a list of steps, and test them against a simple
   independent version.
2. Describe the form and the drawing with `defineSimulator`, and add it to `simulators.ts`. No new page code is needed.
3. Add a question generator in the subject's `generate-question.ts`.
4. Write the lesson and questions in `src/content`, then list them in `catalogue.ts` and `lookup.ts`.

The tests then check every step of every simulation, and that the engine confirms every calculated answer.
Ids and titles of lesson parts must be unique across topics, because generated questions are found again by id and seed.

Requirements and deferred work are in [docs/PRD.md](docs/PRD.md).
