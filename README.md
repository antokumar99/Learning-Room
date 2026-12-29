# CSE Learning Room

Learn computer science by running it. Two rooms so far:

- **Sorting:** bubble, selection, insertion and merge sort
- **Binary search:** linear search, binary search and first match (lower bound)

## Run it

Needs Node.js 20.11 or newer.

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

In production, set the same variables on the host, with an `https` address for `BETTER_AUTH_URL`.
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
| `src/modules/dsa/sorting`, `searching` | One folder per topic: algorithms, question generator, renderer |
| `src/components/learning` | The learning room, and the simulator layout every topic shares |
| `src/modules/registry.tsx` | Connects a lesson to its simulation |
| `src/engine/simulation` | Frame format and playback, shared by any simulation |
| `src/engine/evaluation` | Marks answers with deterministic code |
| `src/lib/progress.ts` | Progress rules and recommendations |
| `src/lib/progress-store.ts` | Saves progress in the browser, then uploads it for signed-in students |
| `src/lib/server` | Database, sign-in and progress storage |
| `src/app/api` | HTTP endpoints for sign-in and progress |

An algorithm runs once and returns a list of frames. Each frame is a full snapshot with a sentence describing
the step. Renderers only draw frames, so a 3D view could use the same ones.

Uploads carry a student's answer, never a verdict: the server marks every answer again before storing it.
Keep question ids and option texts stable, because saved answers refer to them.

## Add a question

Add it to the topic's file in `src/content/dsa`. For a numeric or tracing question, also add its computed answer to
that topic's test (`evaluation.test.ts` or `searching.test.ts`). The tests fail until the engine confirms the answer.

## Add a topic

1. Create a folder in `src/modules/dsa` with functions that return a list of steps, and test them.
2. Write the lesson and questions in `src/content/dsa`, then list them in `catalogue.ts` and `lookup.ts`.
3. Draw one step in a stage component, wrap it in `SimulationLayout`, and register it in `registry.tsx`.

Algorithm ids must be unique across topics, because generated questions are found again by algorithm and seed.

Requirements and deferred work are in [docs/PRD.md](docs/PRD.md).
