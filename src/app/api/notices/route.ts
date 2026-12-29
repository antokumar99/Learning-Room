import type { Notices } from "@/lib/assignments";
import { getCurrentUser } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { guarded, jsonError } from "@/lib/server/http";
import { listAnnouncements, listAssignments } from "@/lib/server/notices";

const ANNOUNCEMENTS_SHOWN = 5;

export const GET = (request: Request) =>
  guarded(async () => {
    if (!(await getCurrentUser(request.headers))) return jsonError(401, "Sign in to see notices.");
    const db = await getDb();
    const [announcements, assignments] = await Promise.all([listAnnouncements(db, ANNOUNCEMENTS_SHOWN), listAssignments(db)]);
    return Response.json({ announcements, assignments } satisfies Notices, { headers: { "Cache-Control": "no-store" } });
  });
