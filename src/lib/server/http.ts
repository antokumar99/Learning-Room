import "server-only";
import { MongoNetworkError, MongoServerSelectionError } from "mongodb";
import { NotConfiguredError } from "./db";

export const jsonError = (status: number, message: string) => Response.json({ message }, { status });

/** The request's JSON, or the response that refuses it. */
export async function readJson(request: Request, maxLength: number): Promise<{ json: unknown } | Response> {
  // Requiring JSON also stops other sites from posting here with a plain form.
  if (!request.headers.get("content-type")?.startsWith("application/json")) return jsonError(415, "Send JSON.");
  if (Number(request.headers.get("content-length")) > maxLength) return jsonError(413, "That upload is too large.");
  const text = await request.text();
  if (text.length > maxLength) return jsonError(413, "That upload is too large.");
  try {
    return { json: JSON.parse(text) };
  } catch {
    return jsonError(400, "The upload is not valid JSON.");
  }
}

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
