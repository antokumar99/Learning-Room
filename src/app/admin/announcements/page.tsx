import type { Metadata } from "next";
import { AnnouncementForm } from "@/components/admin/AnnouncementForm";
import { Editable } from "@/components/admin/Editable";
import { LocalTime } from "@/components/ui/LocalTime";
import { getDb } from "@/lib/server/db";
import { listAnnouncements } from "@/lib/server/notices";
import { requireAdmin } from "@/lib/server/require-admin";

export const metadata: Metadata = { title: "Announcements" };

export default async function AnnouncementsPage() {
  await requireAdmin();
  const announcements = await listAnnouncements(await getDb());
  return (
    <>
      <header>
        <h1 className="text-3xl">Announcements</h1>
        <p className="mt-2 text-muted">The latest five appear on every signed-in student’s dashboard. No email is sent.</p>
      </header>
      <section className="panel p-5">
        <h2 className="mb-4 text-xl">New announcement</h2>
        <AnnouncementForm />
      </section>
      <section>
        <h2 className="mb-3 text-xl">Posted</h2>
        {announcements.length === 0 ? (
          <p className="text-muted">None yet.</p>
        ) : (
          <ul className="space-y-4">
            {announcements.map((a) => (
              <li key={a.id} className="panel p-5">
                <Editable announcement={a}>
                  <h3 className="break-words text-lg">{a.title}</h3>
                  <p className="text-sm text-muted">
                    <LocalTime at={a.createdAt} />
                  </p>
                  <p className="mt-2 max-w-prose whitespace-pre-line break-words">{a.body}</p>
                </Editable>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
