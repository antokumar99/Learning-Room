import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LearningRoom } from "@/components/learning/LearningRoom";
import { SUBJECTS, findLesson } from "@/content/catalogue";

type Props = { params: Promise<{ subject: string; topic: string }> };

export const dynamicParams = false;
export const generateStaticParams = () =>
  SUBJECTS.flatMap((s) => s.topics.filter((t) => t.available).map((t) => ({ subject: s.id, topic: t.id })));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { subject, topic } = await params;
  return { title: findLesson(subject, topic)?.title };
}

export default async function TopicPage({ params }: Props) {
  const { subject, topic } = await params;
  const lesson = findLesson(subject, topic);
  if (!lesson) notFound();
  return (
    <Suspense fallback={<p>Loading the learning room…</p>}>
      <LearningRoom lesson={lesson} />
    </Suspense>
  );
}
