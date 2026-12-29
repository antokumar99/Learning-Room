import type { Metadata } from "next";
import { LocalTime } from "@/components/ui/LocalTime";
import { Table } from "@/components/ui/figures";
import { auditLog } from "@/lib/server/analytics";
import { getDb } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/require-admin";

export const metadata: Metadata = { title: "Admin log" };

export default async function LogPage() {
  await requireAdmin();
  const entries = await auditLog(await getDb());
  return (
    <>
      <header>
        <h1 className="text-3xl">Admin log</h1>
        <p className="mt-2 text-muted">The latest 100 changes made by administrators. Entries cannot be edited here.</p>
      </header>
      {entries.length === 0 ? (
        <p className="text-muted">No changes yet.</p>
      ) : (
        <Table head={["When", "Administrator", "Change", "Item"]}>
          {entries.map((e) => (
            <tr key={e.id}>
              <td>
                <LocalTime at={e.at} />
              </td>
              <td>{e.adminName}</td>
              <td>{e.action}</td>
              <td className="break-words">{e.target}</td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}
