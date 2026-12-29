import { z } from "zod";

const answer = z.union([z.string(), z.number(), z.boolean(), z.array(z.number())]);

const base = {
  id: z.string().min(1),
  topicId: z.string().min(1),
  /** The part of the topic it covers, for example one algorithm. */
  variantId: z.string().min(1),
  text: z.string().min(1),
  difficulty: z.enum(["easy", "medium", "hard"]),
  explanation: z.string().min(1),
  /** Ordered from a small nudge to a near-complete method. */
  hints: z.array(z.string().min(1)).min(1),
  /** Predictable wrong answers, and what each one suggests went wrong. */
  mistakes: z.array(z.object({ answer, why: z.string().min(1) })).default([]),
  source: z.enum(["bank", "generated"]),
  status: z.enum(["draft", "verified"]),
};

export const questionSchema = z.discriminatedUnion("type", [
  z.object({
    ...base,
    type: z.literal("mcq"),
    options: z.array(z.object({ id: z.string(), text: z.string() })).min(2),
    correct: z.string(),
  }),
  z.object({ ...base, type: z.literal("boolean"), correct: z.boolean() }),
  z.object({ ...base, type: z.literal("numeric"), correct: z.number(), tolerance: z.number().min(0).default(0) }),
  z.object({ ...base, type: z.literal("text"), accepted: z.array(z.string().min(1)).min(1) }),
  z.object({
    ...base,
    type: z.literal("sequence"),
    correct: z.array(z.number()).min(1),
    /** `arrangement`: the same values in a new order. `steps`: a list whose length is part of the answer. */
    asks: z.enum(["arrangement", "steps"]).default("arrangement"),
  }),
]);

export type Question = z.infer<typeof questionSchema>;
export type QuestionInput = z.input<typeof questionSchema>;
export type Difficulty = Question["difficulty"];

export const MARKS: Record<Difficulty, number> = { easy: 1, medium: 2, hard: 3 };
