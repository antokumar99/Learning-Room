import { questionSchema, type Question, type QuestionInput } from "@/types/question";

export type QuestionDraft = QuestionInput extends infer Q
  ? Q extends QuestionInput
    ? Omit<Q, "topicId" | "variantId" | "source" | "status">
    : never
  : never;

/** Check a list of hand-written questions and label them with where they belong. */
export const bank = (topicId: string, variantId: string, drafts: QuestionDraft[]): Question[] =>
  drafts.map((d) => questionSchema.parse({ ...d, topicId, variantId, source: "bank", status: "verified" }));
