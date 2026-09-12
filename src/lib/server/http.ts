import "server-only";
import { MongoNetworkError, MongoServerSelectionError } from "mongodb";
import { NotConfiguredError } from "./db";

export const jsonError = (status: number, message: string) => Response.json({ message }, { status });

/** Turn unexpected failures into a plain response. Details go to the server log only. */
export async function guarded(run: () => Promise<Response>): Promise<Response> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof NotConfiguredError) {
      console.warn(`Accounts are unavailable: ${error.message}`);
      return jsonError(503, "Accounts are not available on this server.");
    }
    if (error instanceof MongoServerSelectionError || error instanceof MongoNetworkError) {
      console.error(`The database could not be reached. Check that it is running and MONGODB_URI is right. ${error.message}`);
      return jsonError(503, "Accounts are not available right now.");
    }
    console.error(error);
    return jsonError(500, "Something went wrong on the server.");
  }
}
