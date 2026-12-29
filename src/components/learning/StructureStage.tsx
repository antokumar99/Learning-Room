import type { NodeState, Scene, SceneEdge } from "@/modules/simulator";

const FILL: Record<NodeState, string> = {
  idle: "fill-surface stroke-muted",
  active: "fill-(--bar-compare) stroke-(--bar-compare)",
  done: "fill-(--bar-ordered) stroke-(--bar-sorted)",
  new: "fill-surface stroke-(--bar-move)",
  out: "fill-sunken stroke-muted",
};
/** Outlines differ as well as colours: thick for new, dashed for out. */
const outline = (state: NodeState) => ({ strokeWidth: state === "new" ? 4 : 2, strokeDasharray: state === "out" ? "5 4" : undefined });
const TEXT: Record<NodeState, string> = { idle: "fill-ink", active: "fill-surface", done: "fill-ink", new: "fill-ink", out: "fill-muted" };

const EDGE: Record<SceneEdge["state"], string> = { idle: "stroke-muted", active: "stroke-(--bar-compare)", done: "stroke-(--bar-sorted)", out: "stroke-line" };

const HALF = 23;

export function StructureStage({ scene, alt, moveMs }: { scene: Scene; alt: string; moveMs: number }) {
  return (
    <div className="overflow-x-auto">
      <svg
        role="img"
        aria-label={alt}
        viewBox={`0 0 ${scene.width} ${scene.height}`}
        className="mx-auto block h-auto w-full"
        // Below this width the numbers would be too small to read, so the picture scrolls instead.
        style={{ minWidth: scene.width * 0.68, maxWidth: scene.width * 1.25, "--move-ms": `${moveMs}ms` } as React.CSSProperties}
      >
        <defs>
          <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="15" markerHeight="15" orient="auto-start-reverse">
            <path d="M0 0 10 5 0 10z" fill="context-stroke" />
          </marker>
        </defs>
        {scene.edges.map((e) => {
          const [x1, y1] = e.from;
          const [x2, y2] = e.to;
          return (
            <path
              key={e.key}
              d={`M${x1} ${y1}Q${(x1 + x2) / 2} ${(y1 + y2) / 2 - (e.bend ?? 0) * 2} ${x2} ${y2}`}
              fill="none"
              strokeWidth={e.state === "idle" || e.state === "out" ? 2 : 5}
              strokeDasharray={e.state === "out" ? "5 4" : undefined}
              markerEnd={e.arrow ? "url(#arrow)" : undefined}
              className={EDGE[e.state]}
            />
          );
        })}
        {scene.nodes.map((n) => (
          <g key={n.key} data-testid="node" data-state={n.state} className="scene-node" style={{ transform: `translate(${n.x}px, ${n.y}px)` }}>
            {n.shape === "circle" ? (
              <circle r={HALF} className={FILL[n.state]} {...outline(n.state)} />
            ) : (
              <rect x={-(n.width ?? HALF * 2) / 2} y={-HALF} width={n.width ?? HALF * 2} height={HALF * 2} rx={5} className={FILL[n.state]} {...outline(n.state)} />
            )}
            <text textAnchor="middle" dy="0.35em" className={`font-mono text-[18px] font-bold ${TEXT[n.state]}`}>
              {n.label}
            </text>
            {n.below && (
              <text textAnchor="middle" y={HALF + 20} className="fill-muted font-mono text-[14px]">
                {n.below}
              </text>
            )}
            {n.tags && n.tags.length > 0 && (
              <text textAnchor="middle" y={-HALF - 11} className="fill-ink font-mono text-[14px] font-bold">
                {n.tags.join(", ")}
              </text>
            )}
          </g>
        ))}
        {scene.texts.map((t) => (
          <text key={t.key} x={t.x} y={t.y} textAnchor="middle" className="fill-ink text-[15px]">
            {t.text}
          </text>
        ))}
      </svg>
    </div>
  );
}

export function StructureSwatch({ state }: { state: NodeState }) {
  return (
    <svg width="18" height="18" viewBox="-9 -9 18 18" aria-hidden>
      <rect x={-7} y={-7} width={14} height={14} rx={2} className={FILL[state]} strokeWidth={state === "new" ? 3 : 1.5} strokeDasharray={state === "out" ? "3 2" : undefined} />
    </svg>
  );
}
