import type { Metadata } from "next";
import Link from "next/link";
import { LocalTime } from "@/components/ui/LocalTime";
import { Table, percent } from "@/components/ui/figures";
import { ACCOUNT_FILTERS, VARIANTS, listPeople, type AccountFilter, type PeopleQuery } from "@/lib/server/analytics";
import { getDb } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/require-admin";

export const metadata: Metadata = { title: "Accounts" };

const FILTER_LABEL: Record<AccountFilter, string> = { all: "Everyone", students: "Students", admins: "Administrators", suspended: "Suspended" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function AccountsPage({ searchParams }: Props) {
  await requireAdmin();
  const params = await searchParams;
  const one = (name: string) => (typeof params[name] === "string" ? params[name] : "");
  const query: PeopleQuery = {
    search: one("q"),
    show: ACCOUNT_FILTERS.find((f) => f === one("show")) ?? "all",
    sort: one("sort") === "name" ? "name" : "newest",
    page: Math.trunc(Number(one("page"))) || 1,
  };
  const { rows, total, page, pages } = await listPeople(await getDb(), query);
  const pageHref = (n: number) =>
    `/admin/accounts?${new URLSearchParams({ q: query.search, show: query.show, sort: query.sort, page: String(n) })}`;

  return (
    <>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <h1 className="text-3xl">Accounts</h1>
        {/* A plain link: this downloads a file, so it must not be prefetched or handled as a page. */}
        <a href="/api/admin/export" className="btn" download>
          Export students as CSV
        </a>
      </header>
      <form method="get" className="flex flex-wrap items-end gap-3">
        <label className="min-w-52 flex-1 font-semibold">
          Name or email
          <input name="q" type="search" className="field mt-1 font-normal" defaultValue={query.search} maxLength={100} />
        </label>
        <label className="font-semibold">
          Show
          <select name="show" className="field mt-1 font-normal" defaultValue={query.show}>
            {ACCOUNT_FILTERS.map((f) => (
              <option key={f} value={f}>
                {FILTER_LABEL[f]}
              </option>
            ))}
          </select>
        </label>
        <label className="font-semibold">
          Sort by
          <select name="sort" className="field mt-1 font-normal" defaultValue={query.sort}>
            <option value="newest">Newest first</option>
            <option value="name">Name</option>
          </select>
        </label>
        <button type="submit" className="btn btn-primary">
          Search
        </button>
      </form>

      <section aria-label="Results">
        <p className="mb-3 text-muted">
          {total} {total === 1 ? "account" : "accounts"}
        </p>
        {rows.length > 0 && (
          <Table head={["Name", "Completed", "Answers", "Accuracy", "Last active", "Joined"]} minWidth="48rem">
            {rows.map((p) => (
              <tr key={p.id}>
                <th scope="row" className="max-w-64">
                  <Link href={`/admin/accounts/${p.id}`} className="link break-words">
                    {p.name}
                  </Link>
                  <span className="block break-words text-sm font-normal text-muted">{p.email}</span>
                  {(p.isAdmin || p.suspended) && (
                    <span className={`text-sm ${p.suspended ? "text-bad" : ""}`}>
                      {[p.isAdmin && "Administrator", p.suspended && "Suspended"].filter(Boolean).join(", ")}
                    </span>
                  )}
                </th>
                <td>
                  {p.summary.completed} of {VARIANTS.length}
                </td>
                <td>{p.summary.answers}</td>
                <td>{percent(p.summary.answers ? p.summary.correct / p.summary.answers : null, "–")}</td>
                <td>{p.summary.lastActive ? <LocalTime at={p.summary.lastActive} dateOnly /> : "Not yet"}</td>
                <td>
                  <LocalTime at={p.createdAt} dateOnly />
                </td>
              </tr>
            ))}
          </Table>
        )}
        {pages > 1 && (
          <nav aria-label="Pages" className="mt-4 flex items-center gap-4">
            {page > 1 && (
              <Link href={pageHref(page - 1)} className="btn">
                Previous
              </Link>
            )}
            <span>
              Page {page} of {pages}
            </span>
            {page < pages && (
              <Link href={pageHref(page + 1)} className="btn">
                Next
              </Link>
            )}
          </nav>
        )}
      </section>
    </>
  );
}
