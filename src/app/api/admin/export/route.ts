import { STATE_LABEL, assignmentTitle } from "@/lib/assignments";
import { VARIANTS, allStudents, assignmentResults } from "@/lib/server/analytics";
import { getCurrentUser } from "@/lib/server/auth";
import { csvResponse } from "@/lib/server/csv";
import { getDb } from "@/lib/server/db";
import { guarded, jsonError } from "@/lib/server/http";
import { findAssignment } from "@/lib/server/notices";

const percent = (part: number, whole: number) => (whole === 0 ? null : Math.round((part / whole) * 100));

/** `?assignment=<id>` for one assignment's results, otherwise every student's progress. */
export const GET = (request: Request) =>
  guarded(async () => {
    const admin = await getCurrentUser(request.headers);
    if (!admin) return jsonError(401, "Sign in again to continue.");
    if (!admin.isAdmin) return jsonError(403, "Only administrators can do this.");
    const db = await getDb();
    const today = new Date().toISOString().slice(0, 10);

    const id = new URL(request.url).searchParams.get("assignment");
    if (id) {
      const assignment = await findAssignment(db, id);
      if (!assignment) return jsonError(404, "That assignment no longer exists.");
      const results = await assignmentResults(db, assignment);
      return csvResponse(`assignment-results-${today}.csv`, [
        ["Name", "Email", "Assignment", "Due (UTC)", "Status", "Questions right", "Questions"],
        ...results.map((r) => [r.name, r.email, assignmentTitle(assignment), assignment.dueAt, STATE_LABEL[r.state], r.right, r.questions]),
      ]);
    }

    const students = await allStudents(db);
    return csvResponse(`students-${today}.csv`, [
      ["Name", "Email", "Joined (UTC)", "Last active (UTC)", "Status", "Lessons completed", "Answers", "Accuracy %", ...VARIANTS.map((v) => `${v.variant.title} questions right`)],
      ...students.map(({ summary: s, ...p }) => [
        p.name,
        p.email,
        p.createdAt,
        s.lastActive,
        p.suspended ? "Suspended" : "Active",
        s.completed,
        s.answers,
        percent(s.correct, s.answers),
        ...VARIANTS.map((v) => s.variants[v.key]!.right),
      ]),
    ]);
  });
