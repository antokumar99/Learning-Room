import { syncRequestSchema } from "@/lib/api/sync";
import { getCurrentUser } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { guarded, jsonError, readJson } from "@/lib/server/http";
import { readProgress, saveSync } from "@/lib/server/progress-repo";
import { withinLimit } from "@/lib/server/rate-limit";

const MAX_BODY = 200_000;
const MAX_REQUESTS_PER_MINUTE = 60;

const handle = (request: Request) =>
  guarded(async () => {
    const userId = (await getCurrentUser(request.headers))?.id;
    if (!userId) return jsonError(401, "Sign in to save progress to an account.");
    const db = await getDb();
    if (!(await withinLimit(db, userId, MAX_REQUESTS_PER_MINUTE, 60_000))) return jsonError(429, "Too many requests. Try again in a minute.");

    if (request.method === "POST") {
      const body = await readJson(request, MAX_BODY);
      if (body instanceof Response) return body;
      const parsed = syncRequestSchema.safeParse(body.json);
      if (!parsed.success) return jsonError(400, "The upload has the wrong format.");
      await saveSync(db, userId, parsed.data);
    }

    return Response.json(await readProgress(db, userId), { headers: { "Cache-Control": "no-store" } });
  });

export { handle as GET, handle as POST };
