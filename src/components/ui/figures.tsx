import { STATE_LABEL, type AssignmentState } from "@/lib/assignments";

export const percent = (x: number | null, none = "None yet") => (x === null ? none : `${Math.round(x * 100)}%`);

export function Stats({ items }: { items: readonly { label: string; value: React.ReactNode; note?: string }[] }) {
  return (
    <dl className="panel grid grid-cols-2 overflow-hidden lg:grid-cols-4">
      {items.map(({ label, value, note }, i) => (
        <div
          key={label}
          className={`flex flex-col border-line p-4 sm:p-5 ${i % 2 ? "border-l" : ""} ${i > 1 ? "border-t lg:border-t-0" : ""} ${i === 2 ? "lg:border-l" : ""}`}
        >
          <dt className="text-sm text-muted">{label}</dt>
          <dd className="mt-1 text-3xl font-bold">{value}</dd>
          {note && <dd className="mt-1 text-sm text-muted">{note}</dd>}
        </div>
      ))}
    </dl>
  );
}

/** A share of a whole. The number is always written beside it. */
export function Meter({ part, whole }: { part: number; whole: number }) {
  return (
    <span aria-hidden className="block h-2 w-full overflow-hidden rounded-sm bg-line">
      <span className="block h-full bg-(--bar-compare)" style={{ width: `${whole === 0 ? 0 : (part / whole) * 100}%` }} />
    </span>
  );
}

const TONE: Record<AssignmentState, string> = { "on-time": "text-good", late: "text-good", open: "", overdue: "text-bad" };
const MARK: Record<AssignmentState, string> = { "on-time": "✓ ", late: "✓ ", open: "", overdue: "! " };

export const StateLabel = ({ state }: { state: AssignmentState }) => (
  <span className={`whitespace-nowrap font-semibold ${TONE[state]}`}>
    <span aria-hidden>{MARK[state]}</span>
    {STATE_LABEL[state]}
  </span>
);

const dayName = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** Answers per day, one bar for each. Hover or tab to a bar for its figure. */
export function ActivityChart({ days, caption }: { days: readonly { day: string; count: number }[]; caption: string }) {
  const max = Math.max(...days.map((d) => d.count));
  const total = days.reduce((n, d) => n + d.count, 0);
  return (
    <figure>
      <figcaption className="text-sm text-muted">{caption}</figcaption>
      <div className="mt-3 flex h-32 items-stretch border-b border-muted" role="group" aria-label={`${caption}: ${total} in total`}>
        {days.map((d, i) => (
          <div
            key={d.day}
            tabIndex={0}
            role="img"
            aria-label={`${dayName(d.day)}: ${d.count}`}
            className="group relative flex flex-1 items-end px-px focus-visible:outline-offset-0"
          >
            <span
              className="mx-auto block w-full max-w-6 rounded-t bg-(--bar-compare) group-hover:opacity-80"
              style={{ height: max === 0 ? 0 : `${(d.count / max) * 82}%`, minHeight: d.count ? 3 : 0 }}
            />
            <span
              className={`pointer-events-none absolute top-0 z-10 hidden whitespace-nowrap rounded-sm bg-ink px-2 py-1 text-xs text-surface group-hover:block group-focus-visible:block ${i < days.length / 2 ? "left-0" : "right-0"}`}
            >
              <strong>{d.count}</strong> on {dayName(d.day)}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-xs text-muted">
        <span>{dayName(days[0]!.day)}</span>
        <span>{max === 0 ? "No answers in this period" : `Busiest day: ${max}`}</span>
        <span>{dayName(days.at(-1)!.day)}</span>
      </div>
    </figure>
  );
}

export function Table({ head, minWidth = "40rem", children }: { head: readonly string[]; minWidth?: string; children: React.ReactNode }) {
  return (
    <div className="panel overflow-x-auto">
      <table className="w-full text-left" style={{ minWidth }}>
        <thead className="bg-sunken text-sm">
          <tr>
            {head.map((h) => (
              <th key={h} scope="col" className="px-4 py-2">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&>tr]:border-t [&>tr]:border-line [&_td]:px-4 [&_td]:py-3 [&_td]:tabular-nums [&_th]:px-4 [&_th]:py-3">
          {children}
        </tbody>
      </table>
    </div>
  );
}
