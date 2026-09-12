import "server-only";
import { MongoClient, type Db } from "mongodb";

/** Accounts need configuration that has not been provided. Guests are unaffected. */
export class NotConfiguredError extends Error {}

export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new NotConfiguredError(`${name} is not set. See .env.example.`);
  return value;
}

export interface AttemptDoc {
  /** `userId:attemptId`, so a repeated upload cannot create a duplicate or touch another student's record. */
  _id: string;
  userId: string;
  attemptId: string;
  topicId: string;
  variantId: string;
  questionId: string;
  questionText: string;
  source: "bank" | "generated";
  submitted: string;
  correct: boolean;
  score: number;
  marks: number;
  hintsUsed: number;
  feedback: string;
  at: string;
  receivedAt: Date;
}

export interface ProgressDoc {
  /** The user id. */
  _id: string;
  read?: Record<string, string>;
  explored?: Record<string, string>;
}

export interface RateDoc {
  _id: string;
  count: number;
  expiresAt: Date;
}

// Kept on globalThis so development reloads reuse one connection pool.
const cache = globalThis as { __mongo?: Promise<MongoClient> | undefined };

/** The connected client, once the database has its indexes. */
export function getClient(): Promise<MongoClient> {
  if (!cache.__mongo) {
    const attempt = connect();
    cache.__mongo = attempt;
    attempt.catch(() => {
      // Start afresh on the next request, so the app recovers once the database is back.
      if (cache.__mongo === attempt) cache.__mongo = undefined;
    });
  }
  return cache.__mongo;
}

async function connect(): Promise<MongoClient> {
  const client = new MongoClient(requireEnv("MONGODB_URI"), { serverSelectionTimeoutMS: 5000 });
  try {
    await client.connect();
    await createIndexes(client.db());
    return client;
  } catch (error) {
    // A client whose first connection failed stays closed and can never be used again.
    await client.close().catch(() => {});
    throw error;
  }
}

export const getDb = async (): Promise<Db> => (await getClient()).db();

async function createIndexes(db: Db) {
  await Promise.all([
    db.collection("attempts").createIndex({ userId: 1, at: -1 }),
    db.collection("rate_limits").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    // Better Auth creates its own lookup and uniqueness indexes. These only clear out expired records.
    // Do not index the same fields here: MongoDB refuses a second index with a different name.
    db.collection("session").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection("verification").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
  ]);
}

/** For tests. */
export async function closeDb() {
  const client = await cache.__mongo?.catch(() => undefined);
  cache.__mongo = undefined;
  await client?.close();
}
