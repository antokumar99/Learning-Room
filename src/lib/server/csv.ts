import "server-only";

type Cell = string | number | null;

/** Quote every cell, and stop spreadsheets from running a cell that looks like a formula. */
function cell(value: Cell): string {
  const text = String(value ?? "");
  const safe = typeof value === "string" && /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

/** Starts with a byte order mark, so Excel reads names in any script correctly. */
export const toCsv = (rows: readonly (readonly Cell[])[]) => `\uFEFF${rows.map((r) => r.map(cell).join(",")).join("\r\n")}\r\n`;

export const csvResponse = (filename: string, rows: readonly (readonly Cell[])[]) =>
  new Response(toCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
