import type { Frame, Slot } from "@/engine/simulation/types";

type State = "idle" | "compare" | "move" | "min" | "ordered" | "sorted";

const LABEL: Record<State, string> = {
  idle: "",
  compare: "compare",
  move: "move",
  min: "min",
  ordered: "ordered",
  sorted: "final",
};

/** Stands in for the label where bars are too narrow for words. */
export const SYMBOL: Record<State, string> = { idle: "", compare: "?", move: "↔", min: "m", ordered: "~", sorted: "✓" };

export const LEGEND: readonly { state: State; text: string }[] = [
  { state: "compare", text: "Being compared" },
  { state: "move", text: "Being moved" },
  { state: "min", text: "Smallest so far" },
  { state: "ordered", text: "In order, may still move" },
  { state: "sorted", text: "Final position" },
];

const MOVES = new Set(["swap", "lift", "write"]);

function stateOf(frame: Frame, lane: "main" | "aux", i: number): State {
  // While comparing, an index with a gap in the main array refers to the value held outside it.
  const activeLane = frame.op === "lift" || (frame.op === "compare" && !frame.main[i]) ? "aux" : "main";
  const active = lane === activeLane && frame.active.includes(i);
  if (active && MOVES.has(frame.op)) return "move";
  if (lane === "main" && frame.marker === i) return "min";
  if (active) return "compare";
  if (lane === "main" && frame.sorted.includes(i)) return "sorted";
  if (lane === "main" && frame.ordered.includes(i)) return "ordered";
  return "idle";
}

const PAD = 24;
const FOOT = 44;

interface Props {
  frame: Frame;
  /** Name of the second row. Omit it for algorithms that hold nothing outside the array. */
  auxLabel?: string;
  moveMs: number;
}

/** Draws one frame. It makes no decisions about the algorithm. */
export function SortStage({ frame, auxLabel, moveMs }: Props) {
  const n = frame.main.length;
  if (n === 0) {
    return <p className="grid h-52 place-items-center text-muted">The array is empty. Enter some values to see them here.</p>;
  }

  const items = [...frame.main, ...frame.aux].flatMap((s) => (s ? [s.value] : []));
  const max = Math.max(0, ...items);
  const min = Math.min(0, ...items);
  const plot = auxLabel ? 110 : 190;
  const scale = plot / (max - min || 1);
  const zero = PAD + max * scale;
  const bars = PAD + plot + (min < 0 ? PAD : 4);
  const laneHeight = bars + FOOT;
  const slot = 100 / n;

  const lanes: { name: "main" | "aux"; label: string; slots: readonly Slot[] }[] = [
    { name: "main", label: "Array", slots: frame.main },
    ...(auxLabel ? [{ name: "aux" as const, label: auxLabel, slots: frame.aux }] : []),
  ];

  const placed = lanes
    .flatMap((lane, row) =>
      lane.slots.flatMap((s, i) => (s ? [{ ...s, i, row, state: stateOf(frame, lane.name, i) }] : [])),
    )
    // A stable DOM order lets each bar keep its element, so it can animate between slots.
    .sort((a, b) => a.id - b.id);

  const describe = (slots: readonly Slot[]) => slots.map((s) => (s ? s.value : "gap")).join(", ");
  const held = frame.aux.flatMap((s) => (s ? [s.value] : []));
  const label = `Array: ${describe(frame.main)}.${auxLabel && held.length ? ` ${auxLabel}: ${held.join(", ")}.` : ""}`;

  return (
    <div role="img" aria-label={label} className="flex gap-2">
      {auxLabel && (
        <div className="w-12 shrink-0 text-sm font-semibold text-muted">
          {lanes.map((lane) => (
            <div key={lane.name} style={{ height: laneHeight }} className="pt-6">
              {lane.label}
            </div>
          ))}
        </div>
      )}
      <div
        className="relative min-w-0 flex-1"
        style={{ height: laneHeight * lanes.length, "--move-ms": `${moveMs}ms` } as React.CSSProperties}
      >
        {frame.range && (
          <div
            className="absolute rounded-md bg-marker/25 dark:bg-marker/15"
            style={{
              left: `${frame.range[0] * slot}%`,
              width: `${(frame.range[1] - frame.range[0] + 1) * slot}%`,
              top: 0,
              height: laneHeight - 4,
            }}
          />
        )}
        {lanes.map((lane, row) => (
          <div key={lane.name}>
            <div className="absolute inset-x-0 border-t-2 border-line" style={{ top: row * laneHeight + zero }} />
            {lane.slots.map((_, i) => (
              <div
                key={i}
                className="absolute text-center font-mono text-xs leading-5 text-muted"
                style={{ left: `${i * slot}%`, width: `${slot}%`, top: row * laneHeight + bars }}
              >
                {i}
              </div>
            ))}
          </div>
        ))}
        {placed.map((p) => {
          const height = Math.max(3, Math.abs(p.value) * scale);
          const negative = p.value < 0;
          return (
            <div
              key={p.id}
              data-testid="bar"
              data-state={p.state}
              className="stage-item absolute"
              style={{ left: `${p.i * slot}%`, width: `${slot}%`, top: p.row * laneHeight, height: laneHeight }}
            >
              <div
                className="absolute inset-x-[12%] rounded-sm"
                style={{ top: negative ? zero : zero - height, height, background: `var(--bar-${p.state})` }}
              />
              <div
                className="absolute inset-x-0 text-center font-mono text-sm font-bold leading-5"
                style={{ top: negative ? zero + height + 1 : zero - height - 21 }}
              >
                {p.value}
              </div>
              <div
                className="absolute inset-x-0 text-center text-[11px] font-semibold leading-4 max-sm:hidden"
                style={{ top: bars + 19 }}
              >
                {LABEL[p.state]}
              </div>
              <div className="absolute inset-x-0 text-center text-xs font-bold leading-4 sm:hidden" style={{ top: bars + 19 }}>
                {SYMBOL[p.state]}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
