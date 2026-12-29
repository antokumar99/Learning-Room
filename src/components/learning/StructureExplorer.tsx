"use client";

import { useId, useState } from "react";
import { usePlayer } from "@/engine/simulation/usePlayer";
import { FieldError, type DrawnStep, type Simulator } from "@/modules/simulator";
import { PredictToggle, SimulationLayout } from "./SimulationLayout";
import { StructureStage, StructureSwatch } from "./StructureStage";

interface Props {
  simulator: Simulator;
  active: boolean;
  onFinish: () => void;
}

/** The input form and simulation for any topic that has a `Simulator`. Mount with a new `key` for another simulator. */
export function StructureExplorer({ simulator, active, onFinish }: Props) {
  const [values, setValues] = useState(simulator.presets[0]!.values);
  const [run, setRun] = useState(() => ({ id: 0, frames: simulator.run(simulator.presets[0]!.values) }));
  const [error, setError] = useState<FieldError | null>(null);
  const [predict, setPredict] = useState(false);
  const id = useId();

  const load = (next: readonly string[]) => {
    setValues(next);
    try {
      const frames = simulator.run(next);
      setRun((r) => ({ id: r.id + 1, frames }));
      setError(null);
    } catch (e) {
      if (!(e instanceof FieldError)) throw e;
      setError(e);
    }
  };

  return (
    <div className="space-y-5">
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          load(values);
        }}
      >
        <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
          {simulator.fields.map((f, i) => (
            <div key={f.label} className={i === 0 ? "w-full" : "min-w-32 flex-1 sm:max-w-52"}>
              <label htmlFor={`${id}-${i}`} className="font-semibold">
                {f.label}
              </label>
              <input
                id={`${id}-${i}`}
                className="field mt-1 font-mono"
                value={values[i] ?? ""}
                onChange={(e) => setValues(values.map((v, j) => (j === i ? e.target.value : v)))}
                autoComplete="off"
                maxLength={400}
                aria-invalid={error?.field === i}
                aria-describedby={`${id}-${i}-help${error?.field === i ? ` ${id}-error` : ""}`}
              />
              <p id={`${id}-${i}-help`} className="mt-1 text-sm text-muted">
                {f.help}
              </p>
            </div>
          ))}
        </div>
        {error && (
          <p id={`${id}-error`} role="alert" className="mt-2 font-semibold text-bad">
            {error.message}
          </p>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="submit" className="btn btn-primary">
            Run this
          </button>
          <button type="button" className="btn" onClick={() => load(simulator.random(Math.random))}>
            Random
          </button>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1">
          <span className="text-muted">Try:</span>
          {simulator.presets.map((p) => (
            <button key={p.label} type="button" className="link min-h-9 cursor-pointer" onClick={() => load(p.values)}>
              {p.label}
            </button>
          ))}
        </div>
      </form>
      <PredictToggle checked={predict} onChange={setPredict} />
      <Run key={run.id} simulator={simulator} frames={run.frames} predict={predict} active={active} onFinish={onFinish} />
    </div>
  );
}

function Run({ simulator, frames, predict, active, onFinish }: Props & { frames: readonly DrawnStep[]; predict: boolean }) {
  const player = usePlayer(frames, { active, predict, onFinish });
  const { frame } = player;
  return (
    <SimulationLayout
      player={player}
      step={frame}
      predict={predict}
      pseudocode={simulator.pseudocode}
      counts={frame.counts}
      legend={simulator.legend.map(({ state, text }) => ({ key: state, text, swatch: <StructureSwatch state={state} /> }))}
    >
      <StructureStage scene={frame.scene} alt={frame.alt} moveMs={player.moveMs} />
    </SimulationLayout>
  );
}
