import type { Metadata } from "next";
import Link from "next/link";
import { AssignmentForm } from "@/components/admin/AssignmentForm";
import { Editable } from "@/components/admin/Editable";
import { LocalTime } from "@/components/ui/LocalTime";
import { assignmentTitle } from "@/lib/assignments";
import { getDb } from "@/lib/server/db";
import { listAssignments } from "@/lib/server/notices";
import { requireAdmin } from "@/lib/server/require-admin";

export const metadata: Metadata = { title: "Assignments" };

export default async function AssignmentsPage() {
  await requireAdmin();
  const assignments = await listAssignments(await getDb());
  const now = new Date().toISOString();
  return (
    <>
      <header>
        <h1 className="text-3xl">Assignments</h1>
        <p className="mt-2 max-w-prose text-muted">
          An assignment appears on every student’s dashboard. It completes by itself once the student has read the material, run a
          simulation to the end and got at least 70% of the questions right.
        </p>
      </header>
      <section className="panel p-5">
        <h2 className="mb-4 text-xl">Set an assignment</h2>
        <AssignmentForm />
      </section>
      <section>
        <h2 className="mb-3 text-xl">All assignments</h2>
        {assignments.length === 0 ? (
          <p className="text-muted">None yet.</p>
        ) : (
          <ul className="space-y-4">
            {assignments.map((a) => (
              <li key={a.id} className="panel p-5">
                <Editable assignment={a}>
                  <h3 className="text-lg">
                    <Link href={`/admin/assignments/${a.id}`} className="link">
                      {assignmentTitle(a)}
                    </Link>
                  </h3>
                  <p className="mt-1 text-muted">
                    {a.dueAt < now ? "Closed" : "Due"} <LocalTime at={a.dueAt} />
                  </p>
                  {a.instructions && <p className="mt-2 max-w-prose whitespace-pre-line break-words">{a.instructions}</p>}
                </Editable>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
