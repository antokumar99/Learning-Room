import { reportSchema } from "@/lib/api/reports";
import { getCurrentUser } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { guarded, jsonError, readJson } from "@/lib/server/http";
import { withinLimit } from "@/lib/server/rate-limit";
import { saveReport } from "@/lib/server/reports";

const HOUR_MS = 3_600_000;
const PER_PERSON = 10;
/** Addresses can be faked, so there is also a limit for everyone together. */
const FOR_EVERYONE = 300;

/** Open to guests too: problems matter most to people who cannot sign in. */
export const POST = (request: Request) =>
  guarded(async () => {
    const body = await readJson(request, 10_000);
    if (body instanceof Response) return body;
    const parsed = reportSchema.safeParse(body.json);
    if (!parsed.success) return jsonError(400, parsed.error.issues[0]?.message ?? "The report has the wrong format.");
    const db = await getDb();
    const userId = (await getCurrentUser(request.headers))?.id ?? null;
    const who = userId ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim().slice(0, 60) ?? "unknown";
    const { kind } = parsed.data;
    const allowed =
      (await withinLimit(db, `report:${kind}:${who}`, PER_PERSON, HOUR_MS)) && (await withinLimit(db, `report:${kind}:all`, FOR_EVERYONE, HOUR_MS));
    if (!allowed) return jsonError(429, "Too many reports in a short time. Try again in an hour.");
    await saveReport(db, parsed.data, userId);
    return Response.json({ ok: true });
  });
