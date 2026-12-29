import Link from "next/link";
import { ActivityChart, Meter, Stats, Table, percent } from "@/components/ui/figures";
import { needsReview, overview, questionStats } from "@/lib/server/analytics";
import { getDb } from "@/lib/server/db";
import { openReports } from "@/lib/server/reports";
import { requireAdmin } from "@/lib/server/require-admin";

export default async function OverviewPage() {
  await requireAdmin();
  const db = await getDb();
  const [o, questions, reports] = await Promise.all([overview(db), questionStats(db), openReports(db)]);
  const review = questions.filter(needsReview).length;

  return (
    <>
      <header>
        <h1 className="text-3xl">Overview</h1>
        <p className="mt-2 text-muted">Administrators’ own answers are not counted.</p>
        {reports > 0 && (
          <p className="mt-2">
            <Link href="/admin/reports" className="link">
              {reports} open {reports === 1 ? "report" : "reports"}
            </Link>
          </p>
        )}
      </header>
      <Stats
        items={[
          { label: "Students", value: o.students, note: `${o.joinedThisWeek} joined in the last 7 days` },
          { label: "Active", value: o.activeThisWeek, note: "In the last 7 days" },
          { label: "Answers", value: o.answers },
          { label: "Accuracy", value: percent(o.accuracy, "–"), note: "Across all answers" },
        ]}
      />
      <section className="panel p-5">
        <h2 className="mb-1 text-xl">Activity</h2>
        <ActivityChart days={o.activity} caption="Questions answered each day by all students, last 14 days (UTC)" />
      </section>

      <section>
        <h2 className="text-xl">Learning outcomes</h2>
        <p className="mb-3 mt-1 text-muted">How many of the {o.students} students have reached each stage.</p>
        <Table head={["Lesson", "Read", "Simulated", "Completed", "Share completed"]}>
          {o.outcomes.map((v) => (
            <tr key={v.key}>
              <th scope="row">
                {v.title}
                <span className="block text-sm font-normal text-muted">{v.topic}</span>
              </th>
              <td>{v.read}</td>
              <td>{v.explored}</td>
              <td>{v.complete}</td>
              <td>
                <span className="flex items-center gap-3">
                  <span className="w-10 text-right">{percent(o.students ? v.complete / o.students : null, "–")}</span>
                  <Meter part={v.complete} whole={o.students} />
                </span>
              </td>
            </tr>
          ))}
        </Table>
      </section>

      <section>
        <h2 className="text-xl">Students who may need help</h2>
        <p className="mb-3 mt-1 text-muted">Under 50% right in the last 14 days, from at least five answers.</p>
        {o.struggling.length === 0 ? (
          <p>No one at the moment.</p>
        ) : (
          <Table head={["Student", "Answers", "Accuracy"]} minWidth="24rem">
            {o.struggling.map((s) => (
              <tr key={s.id}>
                <th scope="row">
                  <Link href={`/admin/accounts/${s.id}`} className="link">
                    {s.name}
                  </Link>
                </th>
                <td>{s.answers}</td>
                <td>{percent(s.accuracy)}</td>
              </tr>
            ))}
          </Table>
        )}
      </section>

      <section>
        <h2 className="text-xl">Question quality</h2>
        <p className="mt-1">
          {review === 0 ? "No question stands out as too hard." : `${review} ${review === 1 ? "question is" : "questions are"} missed by most students on the first try.`}{" "}
          <Link href="/admin/questions" className="link">
            See how each question performs
          </Link>
        </p>
      </section>
    </>
  );
}
