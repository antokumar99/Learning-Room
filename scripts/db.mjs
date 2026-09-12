// Runs MongoDB for development or tests. Run `npm run db:install` once first.
//   node scripts/db.mjs                      keeps data in .data/db, port 27017
//   node scripts/db.mjs --temporary 27117    throws data away on exit
import { mkdirSync } from "node:fs";
import path from "node:path";
import { startMongo } from "./mongo.mjs";

const args = process.argv.slice(2);
const temporary = args.includes("--temporary");
const port = Number(args.find((a) => /^\d+$/.test(a)) ?? 27017);
const dbPath = temporary ? undefined : path.resolve(import.meta.dirname, "../.data/db");
if (dbPath) mkdirSync(dbPath, { recursive: true });

const server = await startMongo({ ip: "127.0.0.1", port, portGeneration: false, dbPath, storageEngine: "wiredTiger" });
console.log(`MongoDB is running at ${server.getUri()} (${dbPath ?? "temporary data"}). Press Ctrl+C to stop.`);

let stopping = false;
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, async () => {
    if (stopping) return;
    stopping = true;
    await server.stop({ doCleanup: temporary });
    process.exit(0);
  });
}
