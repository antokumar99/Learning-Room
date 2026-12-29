import { z } from "zod";

export const MAX_REPORT = 1000;

export const reportSchema = z.object({
  /** `feedback` is written by a person. `error` is sent by the page when something breaks. */
  kind: z.enum(["feedback", "error"]),
  message: z.string().trim().min(1, "Describe the problem first.").max(MAX_REPORT, `Use at most ${MAX_REPORT} characters.`),
  /** The page only. Anything after "?" is dropped before sending. */
  path: z.string().max(200).startsWith("/"),
});

export type ReportInput = z.infer<typeof reportSchema>;
