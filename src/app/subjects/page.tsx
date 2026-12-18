import type { Metadata } from "next";
import Link from "next/link";
import { SUBJECTS } from "@/content/catalogue";

export const metadata: Metadata = { title: "Subjects" };

export default function SubjectsPage() {
  return (
    <>
      <h1 className="text-3xl">Subjects</h1>
      <ul className="mt-6 space-y-4">
        {SUBJECTS.map((s) => {
          const ready = s.topics.filter((t) => t.available).length;
          return (
            <li key={s.id} className="panel p-6">
              <h2 className="text-xl">
                <Link href={`/subjects/${s.id}`} className="link">
                  {s.title}
                </Link>
              </h2>
              <p className="mt-2 text-muted">{s.description}</p>
              <p className="mt-2">
                {ready} of {s.topics.length} topics ready
              </p>
            </li>
          );
        })}
      </ul>
      <p className="mt-6 max-w-prose text-muted">
        Operating systems, databases, networks and other subjects will follow once this one is complete.
      </p>
    </>
  );
}
