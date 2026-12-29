import type { Metadata } from "next";
import Link from "next/link";
import { ResolveButton } from "@/components/admin/ResolveButton";
import { LocalTime } from "@/components/ui/LocalTime";
import { getDb } from "@/lib/server/db";
import { listReports } from "@/lib/server/reports";
import { requireAdmin } from "@/lib/server/require-admin";

export const metadata: Metadata = { title: "Reports" };

export default async function ReportsPage() {
  await requireAdmin();
  const reports = await listReports(await getDb());
  const groups = [
    { title: "Open", items: reports.filter((r) => !r.resolved), empty: "Nothing to deal with." },
    { title: "Resolved", items: reports.filter((r) => r.resolved), empty: "None yet." },
  ];
  return (
    <>
      <header>
        <h1 className="text-3xl">Reports</h1>
        <p className="mt-2 max-w-prose text-muted">
          Problems sent in by people using the site, and errors the site noticed by itself. Reports are deleted after 180 days.
        </p>
      </header>
      {groups.map(({ title, items, empty }) => (
        <section key={title}>
          <h2 className="mb-3 text-xl">{title}</h2>
          {items.length === 0 ? (
            <p className="text-muted">{empty}</p>
          ) : (
            <ul className="space-y-4">
              {items.map((r) => (
                <li key={r.id} className="panel p-5">
                  <p className="text-sm text-muted">
                    {r.kind === "error" ? "Error" : "Report"} on <span className="font-mono">{r.path}</span>, <LocalTime at={r.lastAt} />
                    {r.count > 1 && `, seen ${r.count} times`}
                    {r.userId && r.userName && (
                      <>
                        , from{" "}
                        <Link href={`/admin/accounts/${r.userId}`} className="link text-ink">
                          {r.userName}
                        </Link>
                      </>
                    )}
                  </p>
                  <p className={`mt-2 whitespace-pre-wrap break-words ${r.kind === "error" ? "font-mono text-sm" : ""}`}>{r.message}</p>
                  <ResolveButton id={r.id} resolved={r.resolved} />
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </>
  );
}
