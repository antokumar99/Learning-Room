# CSE Learning Room

Learn computer science by running it. The first release is a complete sorting room: bubble, selection,
insertion and merge sort.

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
| `src/modules/dsa/sorting` | Algorithms, input rules, renderer |
| `src/modules/registry.tsx` | Connects a lesson to its simulation and questions |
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

Add it to `src/content/dsa/sorting-questions.ts`. For a numeric or tracing question, also add its computed
answer to `evaluation.test.ts`. The tests fail until the engine confirms the answer.

Requirements and deferred work are in [docs/PRD.md](docs/PRD.md).
