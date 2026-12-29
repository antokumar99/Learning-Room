import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AccountActions } from "@/components/admin/AccountActions";
import { AttemptList, LessonRecord } from "@/components/progress/records";
import { LocalTime } from "@/components/ui/LocalTime";
import { StateLabel, Stats, Table, percent } from "@/components/ui/figures";
import { LESSONS } from "@/content/catalogue";
import { questionsFor } from "@/content/lookup";
import { assignmentScope, assignmentTitle, stateFor } from "@/lib/assignments";
import { lessonStatus } from "@/lib/progress";
import { VARIANTS, summarise, toPerson } from "@/lib/server/analytics";
import { getDb, userKey, type UserDoc } from "@/lib/server/db";
import { listAssignments } from "@/lib/server/notices";
import { readProgress } from "@/lib/server/progress-repo";
import { requireAdmin } from "@/lib/server/require-admin";

export const metadata: Metadata = { title: "Account" };

export default async function AccountPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const { id } = await params;
  const db = await getDb();
  const user = await db.collection<UserDoc>("user").findOne({ _id: userKey(id) });
  if (!user) notFound();
  const person = toPerson(user);
  const [progress, summaries, assignments] = await Promise.all([readProgress(db, person.id), summarise(db, [person.id]), listAssignments(db)]);
  const s = summaries.get(person.id)!;
  const now = new Date().toISOString();

  return (
    <>
      <header>
        <Link href="/admin/accounts" className="link">
          All accounts
        </Link>
        <h1 className="mt-3 break-words text-3xl">{person.name}</h1>
        <p className="mt-2 break-words text-muted">
          {person.email}. Joined <LocalTime at={person.createdAt} dateOnly />.
        </p>
        {(person.isAdmin || person.suspended) && (
          <p className="mt-1 font-semibold">{[person.isAdmin && "Administrator", person.suspended && "Suspended"].filter(Boolean).join(", ")}</p>
        )}
      </header>
      <Stats
        items={[
          { label: "Lessons completed", value: `${s.completed} of ${VARIANTS.length}` },
          { label: "Answers", value: s.answers },
          { label: "Accuracy", value: percent(s.answers ? s.correct / s.answers : null, "–") },
          { label: "Last active", value: <span className="text-xl">{s.lastActive ? <LocalTime at={s.lastActive} dateOnly /> : "Not yet"}</span> },
        ]}
      />
      {assignments.length > 0 && !person.isAdmin && (
        <section>
          <h2 className="mb-3 text-xl">Assignments</h2>
          <Table head={["Assignment", "Due", "Status"]} minWidth="28rem">
            {assignments
              .filter((a) => assignmentScope(a))
              .map((a) => (
                <tr key={a.id}>
                  <th scope="row">
                    <Link href={`/admin/assignments/${a.id}`} className="link">
                      {assignmentTitle(a)}
                    </Link>
                  </th>
                  <td>
                    <LocalTime at={a.dueAt} />
                  </td>
                  <td>
                    <StateLabel state={stateFor(progress, a, now)} />
                  </td>
                </tr>
              ))}
          </Table>
        </section>
      )}
      {LESSONS.map((lesson) => (
        <LessonRecord key={lesson.topicId} lesson={lesson} statuses={lessonStatus(progress, lesson, questionsFor(lesson.topicId))} link={false} />
      ))}
      {person.id === admin.id ? (
        <p className="text-muted">
          This is your own account. Change your name or password on the{" "}
          <Link href="/account" className="link text-ink">
            account page
          </Link>
          .
        </p>
      ) : (
        <AccountActions person={person} />
      )}
      <AttemptList attempts={progress.attempts} empty="No answers yet." />
    </>
  );
}
