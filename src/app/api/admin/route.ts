import { adminActionSchema } from "@/lib/api/admin";
import { RefusedError, runAdminAction } from "@/lib/server/admin-actions";
import { getCurrentUser } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { guarded, jsonError, readJson } from "@/lib/server/http";

export const POST = (request: Request) =>
  guarded(async () => {
    const admin = await getCurrentUser(request.headers);
    if (!admin) return jsonError(401, "Sign in again to continue.");
    if (!admin.isAdmin) return jsonError(403, "Only administrators can do this.");
    const body = await readJson(request, 20_000);
    if (body instanceof Response) return body;
    const parsed = adminActionSchema.safeParse(body.json);
    if (!parsed.success) return jsonError(400, parsed.error.issues[0]?.message ?? "That request has the wrong format.");
    try {
      await runAdminAction(await getDb(), admin, parsed.data);
    } catch (error) {
      if (error instanceof RefusedError) return jsonError(error.status, error.message);
      throw error;
    }
    return Response.json({ ok: true });
  });
