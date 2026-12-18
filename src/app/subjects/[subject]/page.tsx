import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SUBJECTS, findSubject } from "@/content/catalogue";

type Props = { params: Promise<{ subject: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => SUBJECTS.map((s) => ({ subject: s.id }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: findSubject((await params).subject)?.title };
}

export default async function SubjectPage({ params }: Props) {
  const subject = findSubject((await params).subject);
  if (!subject) notFound();
  const ready = subject.topics.filter((t) => t.available);
  const planned = subject.topics.filter((t) => !t.available);
  return (
    <>
      <Link href="/subjects" className="link">
        All subjects
      </Link>
      <h1 className="mt-4 text-3xl">{subject.title}</h1>
      <p className="mt-2 text-lg text-muted">{subject.description}</p>

      <h2 className="mt-8 text-xl">Ready now</h2>
      <ul className="mt-3 space-y-4">
        {ready.map((t) => (
          <li key={t.id} className="panel p-6">
            <h3 className="text-xl">
              <Link href={`/subjects/${subject.id}/${t.id}`} className="link">
                {t.title}
              </Link>
            </h3>
            <p className="mt-2 text-muted">{t.description}</p>
          </li>
        ))}
      </ul>

      <h2 className="mt-10 text-xl">Planned</h2>
      <ul className="mt-3 divide-y divide-line border-y border-line">
        {planned.map((t) => (
          <li key={t.id} className="flex flex-wrap gap-x-4 py-3">
            <span className="w-48 font-semibold">{t.title}</span>
            <span className="text-muted">{t.description}</span>
          </li>
        ))}
      </ul>
    </>
  );
}
