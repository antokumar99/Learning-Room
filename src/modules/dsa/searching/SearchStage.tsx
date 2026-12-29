import type { SearchFrame } from "./algorithms";

type State = "open" | "out" | "checking" | "found";

const CELL: Record<State, string> = {
  open: "border-muted bg-surface",
  // Struck through and dashed as well as faded, so colour is never the only cue.
  out: "border-dashed border-line bg-sunken text-muted line-through",
  checking: "border-(--bar-compare) bg-(--bar-compare) text-surface",
  found: "border-(--bar-sorted) bg-(--bar-sorted) text-surface",
};

export const LEGEND: readonly { state: State; text: string }[] = [
  { state: "checking", text: "Being compared" },
  { state: "open", text: "Still possible" },
  { state: "out", text: "Ruled out" },
  { state: "found", text: "Found" },
];

export const Swatch = ({ state }: { state: State }) => <span className={`size-4 rounded-sm border-2 ${CELL[state]}`} />;

const POINTER_ROWS = ["lo", "mid", "hi"] as const;
const ROW = 22;

interface Props {
  frame: SearchFrame;
  values: readonly number[];
  target: number;
  /** Leave room for a pointer one past the last index. */
  showEnd: boolean;
  /** One pointer row instead of three, for linear search. */
  single: boolean;
  moveMs: number;
}

/** Draws one frame. It makes no decisions about the algorithm. */
export function SearchStage({ frame, values, target, showEnd, single, moveMs }: Props) {
  const n = values.length;
  if (n === 0) {
    return <p className="grid h-52 place-items-center text-muted">The array is empty. Enter some values to see them here.</p>;
  }
  const columns = n + (showEnd ? 1 : 0);
  const width = 100 / columns;
  const { open, pointers } = frame;

  const stateOf = (i: number): State => {
    if (frame.result === i) return "found";
    if (frame.checking === i) return "checking";
    return open && i >= open[0] && i <= open[1] ? "open" : "out";
  };

  const rows = single ? (["i"] as const) : POINTER_ROWS;
  const places = rows.flatMap((name) => (pointers[name] === undefined ? [] : [`${name} is ${pointers[name]}`]));
  const label = [
    `Array: ${values.join(", ")}.`,
    `Target: ${target}.`,
    open ? `Still possible: ${open[0] === open[1] ? `index ${open[0]}` : `indices ${open[0]} to ${open[1]}`}.` : "Nothing is left.",
    places.length ? `${places.join(", ")}.` : "",
  ].join(" ");

  return (
    <div role="img" aria-label={label.trim()} style={{ "--move-ms": `${moveMs}ms` } as React.CSSProperties}>
      <p className="mb-4 text-lg">
        Target <span className="ml-1 rounded-sm bg-marker px-2 py-0.5 font-mono font-bold text-marker-ink">{target}</span>
      </p>
      <div className="flex">
        {values.map((value, i) => (
          <div key={i} className="px-px text-center font-mono sm:px-0.5" style={{ width: `${width}%` }}>
            <div
              data-testid="cell"
              data-state={stateOf(i)}
              className={`grid h-12 place-items-center rounded-sm border text-[10px] font-bold tracking-tighter sm:border-2 sm:text-base sm:tracking-normal ${CELL[stateOf(i)]}`}
            >
              {value}
            </div>
            <div className="text-xs leading-6 text-muted">{i}</div>
          </div>
        ))}
        {showEnd && (
          <div className="px-px text-center font-mono text-xs text-muted sm:px-0.5" style={{ width: `${width}%` }}>
            <div className="grid h-12 place-items-center">end</div>
            <div className="leading-6">{n}</div>
          </div>
        )}
      </div>
      {/* hi can sit at -1 and lo at n when nothing is left, so pointers are kept inside the edges. */}
      <div className="relative mt-1" style={{ height: rows.length * ROW }}>
        {rows.map((name, row) => {
          const at = pointers[name];
          if (at === undefined) return null;
          const column = Math.max(0, Math.min(columns - 1, at));
          const outside = at !== column;
          return (
            <div
              key={name}
              data-testid={`pointer-${name}`}
              className="stage-item absolute flex justify-center"
              style={{ left: `${column * width}%`, width: `${width}%`, top: row * ROW }}
            >
              <span
                className={`whitespace-nowrap rounded-sm px-1 font-mono text-xs font-bold leading-5 ${name === "mid" || name === "i" ? "bg-(--bar-compare) text-surface" : "bg-ink text-surface"}`}
              >
                {outside && at < 0 ? "←" : ""}
                {name}
                {outside && at > 0 ? "→" : ""}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
