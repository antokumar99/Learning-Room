import { MAX_REPORT, type ReportInput } from "./api/reports";

const MAX_PER_VISIT = 5;
const sent = new Set<string>();

export const sendReport = (report: ReportInput) =>
  fetch("/api/reports", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(report) });

/** Tell the server that this page broke. Sends the error text and the page, and nothing about the student. */
export function reportError(error: unknown) {
  const message = (error instanceof Error ? `${error.name}: ${error.message}\n${error.stack?.split("\n").slice(1, 5).join("\n") ?? ""}` : String(error)).trim().slice(0, MAX_REPORT);
  if (!message || sent.has(message) || sent.size >= MAX_PER_VISIT) return;
  sent.add(message);
  // Failing to report must never cause another error.
  sendReport({ kind: "error", message, path: window.location.pathname.slice(0, 200) }).catch(() => {});
}
