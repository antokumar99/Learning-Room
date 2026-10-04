import { syncRequestSchema } from "@/lib/api/sync";
import { getUserId } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { guarded, jsonError } from "@/lib/server/http";
import { readProgress, saveSync } from "@/lib/server/progress-repo";
import { withinLimit } from "@/lib/server/rate-limit";

const MAX_BODY = 200_000;
const MAX_REQUESTS_PER_MINUTE = 60;

const handle = (request: Request) =>
  guarded(async () => {
    const userId = await getUserId(request);
    if (!userId) return jsonError(401, "Sign in to save progress to an account.");
    const db = await getDb();
    if (!(await withinLimit(db, userId, MAX_REQUESTS_PER_MINUTE, 60_000))) return jsonError(429, "Too many requests. Try again in a minute.");

    if (request.method === "POST") {
      // Requiring JSON also stops other sites from posting here with a plain form.
      if (!request.headers.get("content-type")?.startsWith("application/json")) return jsonError(415, "Send JSON.");
      if (Number(request.headers.get("content-length")) > MAX_BODY) return jsonError(413, "That upload is too large.");
      const text = await request.text();
      if (text.length > MAX_BODY) return jsonError(413, "That upload is too large.");
      let body: unknown;
      try {
        body = JSON.parse(text);
      } catch {
        return jsonError(400, "The upload is not valid JSON.");
      }
      const parsed = syncRequestSchema.safeParse(body);
      if (!parsed.success) return jsonError(400, "The upload has the wrong format.");
      await saveSync(db, userId, parsed.data);
    }

    return Response.json(await readProgress(db, userId), { headers: { "Cache-Control": "no-store" } });
  });

export { handle as GET, handle as POST };
