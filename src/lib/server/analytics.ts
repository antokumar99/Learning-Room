import "server-only";
import type { Db, Filter } from "mongodb";
import { LESSONS } from "@/content/catalogue";
import { QUESTIONS, questionsFor } from "@/content/lookup";
import { assignmentScope, assignmentState, type Assignment, type AssignmentState } from "@/lib/assignments";
import { isPractised, variantKey } from "@/lib/progress";
import type { Question } from "@/types/question";
import { ADMIN_ROLE } from "./auth";
import type { AttemptDoc, AuditDoc, ProgressDoc, UserDoc } from "./db";

const DAY_MS = 86_400_000;
export const PAGE_SIZE = 20;
export const ACTIVITY_DAYS = 14;

/** Every algorithm in teaching order, with its bank questions. */
export const VARIANTS = LESSONS.flatMap((lesson) =>
  lesson.variants.map((variant) => ({
    lesson,
    variant,
    key: variantKey(lesson.topicId, variant.id),
    bank: questionsFor(lesson.topicId).filter((q) => q.variantId === variant.id),
  })),
);

const STUDENTS: Filter<UserDoc> = { role: { $ne: ADMIN_ROLE } };

export interface VariantSummary {
  read: boolean;
  explored: boolean;
  right: number;
  complete: boolean;
}

export interface StudentSummary {
  answers: number;
  correct: number;
  lastActive: string | null;
  variants: Record<string, VariantSummary>;
  completed: number;
}

/**
 * What each of these students has done, optionally as it stood at `until`.
 * Uses the same completion rule as the student's own pages.
 */
export async function summarise(db: Db, userIds: readonly string[], until?: string): Promise<Map<string, StudentSummary>> {
  const ids = [...userIds];
  const [groups, stages] = await Promise.all([
    db
      .collection<AttemptDoc>("attempts")
      .aggregate<{ _id: { userId: string; questionId: string | null }; correctNow: boolean; answers: number; correct: number; last: string }>([
        { $match: { userId: { $in: ids }, ...(until ? { at: { $lte: until } } : {}) } },
        {
          $group: {
            // Generated questions only count towards totals, so they share one group.
            _id: { userId: "$userId", questionId: { $cond: [{ $eq: ["$source", "bank"] }, "$questionId", null] } },
            correctNow: { $top: { sortBy: { at: -1, attemptId: -1 }, output: "$correct" } },
            answers: { $sum: 1 },
            correct: { $sum: { $cond: ["$correct", 1, 0] } },
            last: { $max: "$at" },
          },
        },
      ])
      .toArray(),
    db.collection<ProgressDoc>("progress").find({ _id: { $in: ids } }).toArray(),
  ]);

  const stagesOf = new Map(stages.map((s) => [s._id, s]));
  const groupsOf = Map.groupBy(groups, (g) => g._id.userId);
  const reached = (at: string | undefined) => at !== undefined && (!until || at <= until);

  return new Map(
    ids.map((id) => {
      const mine = groupsOf.get(id) ?? [];
      const own = stagesOf.get(id);
      const rightNow = new Set(mine.filter((g) => g.correctNow).map((g) => g._id.questionId));
      const variants: Record<string, VariantSummary> = {};
      for (const { lesson, key, bank } of VARIANTS) {
        const read = reached(own?.read?.[key]);
        const explored = reached(own?.explored?.[key]);
        const right = bank.filter((q) => rightNow.has(q.id)).length;
        variants[key] = { read, explored, right, complete: read && explored && isPractised(lesson, right, bank.length) };
      }
      const times = [...mine.map((g) => g.last), ...Object.values(own?.read ?? {}), ...Object.values(own?.explored ?? {})].filter(reached);
      return [
        id,
        {
          answers: mine.reduce((n, g) => n + g.answers, 0),
          correct: mine.reduce((n, g) => n + g.correct, 0),
          lastActive: times.sort().at(-1) ?? null,
          variants,
          completed: Object.values(variants).filter((v) => v.complete).length,
        },
      ];
    }),
  );
}

export interface Person {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  isAdmin: boolean;
  suspended: boolean;
}

export const toPerson = (u: UserDoc): Person => ({
  id: u._id.toString(),
  name: u.name,
  email: u.email,
  createdAt: u.createdAt.toISOString(),
  isAdmin: u.role === ADMIN_ROLE,
  suspended: u.suspended === true,
});

export const ACCOUNT_FILTERS = ["all", "students", "admins", "suspended"] as const;
export type AccountFilter = (typeof ACCOUNT_FILTERS)[number];

export interface PeopleQuery {
  search: string;
  show: AccountFilter;
  sort: "newest" | "name";
  page: number;
}

export async function listPeople(db: Db, { search, show, sort, page }: PeopleQuery) {
  const users = db.collection<UserDoc>("user");
  const text = search.trim().slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = { $regex: text, $options: "i" };
  const filter: Filter<UserDoc> = {
    ...(text ? { $or: [{ name: match }, { email: match }] } : {}),
    ...(show === "admins" ? { role: ADMIN_ROLE } : show === "students" ? STUDENTS : show === "suspended" ? { suspended: true } : {}),
  };
  const total = await users.countDocuments(filter);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const current = Math.min(Math.max(1, page), pages);
  const people = (
    await users
      .find(filter)
      .collation({ locale: "en", strength: 2 })
      .sort(sort === "name" ? { name: 1, _id: 1 } : { createdAt: -1, _id: -1 })
      .skip((current - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .toArray()
  ).map(toPerson);
  const summaries = await summarise(db, people.map((p) => p.id));
  return { total, pages, page: current, rows: people.map((p) => ({ ...p, summary: summaries.get(p.id)! })) };
}

export async function allStudents(db: Db) {
  const people = (await db.collection<UserDoc>("user").find(STUDENTS).collation({ locale: "en", strength: 2 }).sort({ name: 1, _id: 1 }).toArray()).map(toPerson);
  const summaries = await summarise(db, people.map((p) => p.id));
  return people.map((p) => ({ ...p, summary: summaries.get(p.id)! }));
}

export interface AssignmentResult extends Person {
  state: AssignmentState;
  right: number;
  questions: number;
}

/** How every student stands on one assignment. */
export async function assignmentResults(db: Db, assignment: Assignment, now = new Date()): Promise<AssignmentResult[]> {
  const scope = assignmentScope(assignment);
  if (!scope) return [];
  const students = await allStudents(db);
  const atDeadline = await summarise(db, students.map((s) => s.id), assignment.dueAt);
  const mine = VARIANTS.filter((v) => v.lesson === scope.lesson && scope.variants.includes(v.variant));
  const done = (s: StudentSummary) => mine.every((v) => s.variants[v.key]!.complete);
  return students.map(({ summary, ...person }) => ({
    ...person,
    state: assignmentState(done(atDeadline.get(person.id)!), done(summary), assignment.dueAt, now.toISOString()),
    right: mine.reduce((n, v) => n + summary.variants[v.key]!.right, 0),
    questions: mine.reduce((n, v) => n + v.bank.length, 0),
  }));
}

export interface QuestionStats {
  question: Question;
  students: number;
  /** Share of students who were right first time, or null before anyone has answered. */
  firstTry: number | null;
  answers: number;
  commonWrong: { answer: string; count: number }[];
}

const MIN_STUDENTS_TO_JUDGE = 5;
const HARD_BELOW = 0.4;
/** Enough answers to judge, and most students got it wrong at first. */
export const needsReview = (q: QuestionStats) => q.students >= MIN_STUDENTS_TO_JUDGE && q.firstTry! < HARD_BELOW;

const adminIds = async (db: Db) =>
  (await db.collection<UserDoc>("user").find({ role: ADMIN_ROLE }, { projection: { _id: 1 } }).toArray()).map((u) => u._id.toString());

/** How each bank question performs. Administrators' own answers are left out. */
export async function questionStats(db: Db): Promise<QuestionStats[]> {
  const attempts = db.collection<AttemptDoc>("attempts");
  const match = { source: "bank" as const, userId: { $nin: await adminIds(db) } };
  const [firsts, wrongs] = await Promise.all([
    attempts
      .aggregate<{ _id: string; students: number; firstRight: number; answers: number }>([
        { $match: match },
        {
          $group: {
            _id: { user: "$userId", question: "$questionId" },
            first: { $top: { sortBy: { at: 1, attemptId: 1 }, output: "$correct" } },
            answers: { $sum: 1 },
          },
        },
        { $group: { _id: "$_id.question", students: { $sum: 1 }, firstRight: { $sum: { $cond: ["$first", 1, 0] } }, answers: { $sum: "$answers" } } },
      ])
      .toArray(),
    attempts
      .aggregate<{ _id: { question: string; answer: string }; count: number }>([
        { $match: { ...match, correct: false } },
        { $group: { _id: { question: "$questionId", answer: "$submitted" }, count: { $sum: 1 } } },
        { $sort: { count: -1, "_id.answer": 1 } },
        { $group: { _id: "$_id.question", top: { $firstN: { input: { _id: "$_id", count: "$count" }, n: 3 } } } },
        { $unwind: "$top" },
        { $replaceRoot: { newRoot: "$top" } },
      ])
      .toArray(),
  ]);
  const statsOf = new Map(firsts.map((f) => [f._id, f]));
  const wrongOf = Map.groupBy(wrongs, (w) => w._id.question);
  return QUESTIONS.map((question) => {
    const s = statsOf.get(question.id);
    return {
      question,
      students: s?.students ?? 0,
      firstTry: s ? s.firstRight / s.students : null,
      answers: s?.answers ?? 0,
      commonWrong: (wrongOf.get(question.id) ?? []).map((w) => ({ answer: w._id.answer, count: w.count })),
    };
  });
}

const STRUGGLING_BELOW = 0.5;

/** The figures on the admin front page. Days are UTC. */
export async function overview(db: Db, now = new Date()) {
  const weekAgo = new Date(now.getTime() - 7 * DAY_MS);
  const firstDay = new Date(now.getTime() - (ACTIVITY_DAYS - 1) * DAY_MS).toISOString().slice(0, 10);
  const students = await allStudents(db);
  const byId = new Map(students.map((s) => [s.id, s]));
  const recent = await db
    .collection<AttemptDoc>("attempts")
    .aggregate<{ _id: { user: string; day: string }; answers: number; correct: number }>([
      { $match: { at: { $gte: firstDay }, userId: { $nin: await adminIds(db) } } },
      { $group: { _id: { user: "$userId", day: { $substrBytes: ["$at", 0, 10] } }, answers: { $sum: 1 }, correct: { $sum: { $cond: ["$correct", 1, 0] } } } },
    ])
    .toArray();

  const perDay = new Map<string, number>();
  for (const r of recent) perDay.set(r._id.day, (perDay.get(r._id.day) ?? 0) + r.answers);
  const struggling = [...Map.groupBy(recent, (r) => r._id.user)].flatMap(([id, days]) => {
    const person = byId.get(id);
    const answers = days.reduce((n, d) => n + d.answers, 0);
    const accuracy = days.reduce((n, d) => n + d.correct, 0) / answers;
    return person && !person.suspended && answers >= MIN_STUDENTS_TO_JUDGE && accuracy < STRUGGLING_BELOW ? [{ id, name: person.name, answers, accuracy }] : [];
  });
  const answers = students.reduce((n, s) => n + s.summary.answers, 0);
  const correct = students.reduce((n, s) => n + s.summary.correct, 0);

  return {
    students: students.length,
    joinedThisWeek: students.filter((s) => s.createdAt >= weekAgo.toISOString()).length,
    activeThisWeek: students.filter((s) => (s.summary.lastActive ?? "") >= weekAgo.toISOString()).length,
    answers,
    accuracy: answers === 0 ? null : correct / answers,
    activity: Array.from({ length: ACTIVITY_DAYS }, (_, i) => {
      const day = new Date(now.getTime() - (ACTIVITY_DAYS - 1 - i) * DAY_MS).toISOString().slice(0, 10);
      return { day, count: perDay.get(day) ?? 0 };
    }),
    outcomes: VARIANTS.map(({ key, lesson, variant }) => {
      const count = (test: (v: VariantSummary) => boolean) => students.filter((s) => test(s.summary.variants[key]!)).length;
      return { key, topic: lesson.title, title: variant.title, read: count((v) => v.read), explored: count((v) => v.explored), complete: count((v) => v.complete) };
    }),
    struggling: struggling.sort((a, b) => a.accuracy - b.accuracy).slice(0, 5),
  };
}

export async function auditLog(db: Db, limit = 100) {
  const docs = await db.collection<AuditDoc>("audit_log").find().sort({ at: -1 }).limit(limit).toArray();
  return docs.map((d) => ({ id: d._id.toString(), at: d.at.toISOString(), adminName: d.adminName, action: d.action, target: d.target }));
}
