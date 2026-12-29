import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LocalTime } from "@/components/ui/LocalTime";
import { StateLabel, Stats, Table } from "@/components/ui/figures";
import { STATE_LABEL, assignmentTitle, type AssignmentState } from "@/lib/assignments";
import { assignmentResults } from "@/lib/server/analytics";
import { getDb } from "@/lib/server/db";
import { findAssignment } from "@/lib/server/notices";
import { requireAdmin } from "@/lib/server/require-admin";

export const metadata: Metadata = { title: "Assignment results" };

export default async function AssignmentPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const db = await getDb();
  const assignment = await findAssignment(db, id);
  if (!assignment) notFound();
  const results = await assignmentResults(db, assignment);
  const count = (state: AssignmentState) => results.filter((r) => r.state === state).length;

  return (
    <>
      <header>
        <Link href="/admin/assignments" className="link">
          All assignments
        </Link>
        <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
          <h1 className="text-3xl">{assignmentTitle(assignment)}</h1>
          <a href={`/api/admin/export?assignment=${encodeURIComponent(assignment.id)}`} className="btn" download>
            Export results as CSV
          </a>
        </div>
        <p className="mt-2 text-muted">
          Due <LocalTime at={assignment.dueAt} />
        </p>
        {assignment.instructions && <p className="mt-3 max-w-prose whitespace-pre-line break-words">{assignment.instructions}</p>}
      </header>
      <Stats
        items={(["on-time", "late", "open", "overdue"] as const).map((state) => ({ label: STATE_LABEL[state], value: count(state) }))}
      />
      {results.length === 0 ? (
        <p className="text-muted">There are no students yet.</p>
      ) : (
        <Table head={["Student", "Status", "Questions right"]} minWidth="30rem">
          {results.map((r) => (
            <tr key={r.id}>
              <th scope="row">
                <Link href={`/admin/accounts/${r.id}`} className="link break-words">
                  {r.name}
                </Link>
                <span className="block break-words text-sm font-normal text-muted">{r.email}</span>
              </th>
              <td>
                <StateLabel state={r.state} />
              </td>
              <td>
                {r.right} of {r.questions}
              </td>
            </tr>
          ))}
        </Table>
      )}
      <p className="max-w-prose text-sm text-muted">
        Completion times come from each student’s device, because work done offline is uploaded later. Treat a close call with care.
      </p>
    </>
  );
}
