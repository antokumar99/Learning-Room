import { z } from "zod";

export const MAX_BATCH = 100;
export const MAX_ANSWER_LENGTH = 200;

const timestamp = z.iso.datetime();
const stages = z.record(z.string().max(100), timestamp).refine((r) => Object.keys(r).length <= 500);

/**
 * What a browser may upload. It carries the student's answer but no verdict:
 * the server marks every answer itself.
 */
export const syncRequestSchema = z.object({
  read: stages,
  explored: stages,
  attempts: z
    .array(
      z.object({
        id: z.uuid(),
        questionId: z.string().max(100),
        submitted: z.string().max(MAX_ANSWER_LENGTH),
        hintsUsed: z.number().int().min(0),
        at: timestamp,
      }),
    )
    .max(MAX_BATCH),
});

export type SyncRequest = z.infer<typeof syncRequestSchema>;
