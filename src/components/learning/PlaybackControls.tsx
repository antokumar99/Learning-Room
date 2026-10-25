import { SPEEDS, type Player } from "@/engine/simulation/usePlayer";

export function PlaybackControls({ player, predict }: { player: Player; predict: boolean }) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn btn-primary min-w-24" onClick={player.toggle}>
          {player.playing ? "Pause" : player.index === player.last ? "Replay" : "Play"}
        </button>
        <button type="button" className="btn" onClick={player.back} disabled={!player.canBack}>
          Back
        </button>
        <button type="button" className="btn" onClick={player.next} disabled={!player.canNext}>
          Next step
        </button>
        <button type="button" className="btn" onClick={player.reset}>
          Reset
        </button>
        <label className="ml-auto flex items-center gap-2 font-semibold">
          Speed
          <select className="field w-auto" value={player.speed} onChange={(e) => player.setSpeed(Number(e.target.value))}>
            {SPEEDS.map((s) => (
              <option key={s} value={s}>
                {s}×
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="flex items-center gap-3">
        <input
          type="range"
          aria-label="Step"
          className="h-6 min-w-0 flex-1 accent-ink"
          min={0}
          max={player.last}
          value={player.index}
          disabled={predict}
          onChange={(e) => player.seek(Number(e.target.value))}
        />
        <span className="font-mono text-sm tabular-nums" data-testid="step-count">
          Step {player.index} of {player.last}
        </span>
      </div>
    </div>
  );
}
