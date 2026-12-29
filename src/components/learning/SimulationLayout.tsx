"use client";

import type { Step } from "@/engine/simulation/types";
import type { Player } from "@/engine/simulation/usePlayer";
import { PlaybackControls } from "./PlaybackControls";

interface Props {
  player: Player;
  step: Step;
  predict: boolean;
  pseudocode: readonly string[];
  counts: readonly (readonly [name: string, value: number])[];
  countNote?: string;
  legend: readonly { key: string; swatch: React.ReactNode; text: string }[];
  /** The drawing of the current step. */
  children: React.ReactNode;
}

/** Everything around a simulation's drawing, the same for every topic. */
export function SimulationLayout({ player, step, predict, pseudocode, counts, countNote, legend, children }: Props) {
  const prediction = predict ? step.prediction : undefined;
  const answered = player.answer !== undefined;

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.target !== e.currentTarget) return;
    const action = { ArrowRight: player.next, ArrowLeft: player.back, " ": player.toggle, Home: player.reset }[e.key];
    if (!action) return;
    e.preventDefault();
    action();
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_19rem]">
      <div className="panel p-4 sm:p-6">
        <div tabIndex={0} role="group" aria-label="Simulation. Use the arrow keys to step and space to play." onKeyDown={onKeyDown}>
          {children}
        </div>
        <div className="my-4 min-h-28 border-l-4 border-marker pl-4">
          <p className="text-lg" aria-live={player.playing ? "off" : "polite"} data-testid="step-text">
            {step.description}
          </p>
          {prediction && (
            <div className="mt-2" role="group" aria-label="Prediction">
              <p className="font-semibold">{prediction.prompt}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {prediction.options.map((option, i) => (
                  <button
                    key={option}
                    type="button"
                    className={`btn ${player.answer === i ? "btn-primary disabled:opacity-100" : ""}`}
                    disabled={answered}
                    onClick={() => player.predictNow(i)}
                  >
                    {option}
                  </button>
                ))}
                <span role="status" className="font-semibold">
                  {answered && (player.answer === prediction.answer ? "Right." : `Not this time: ${prediction.options[prediction.answer]}.`)}
                </span>
              </div>
            </div>
          )}
        </div>
        <PlaybackControls player={player} predict={predict} />
        {predict && (
          <p className="mt-3 text-muted">
            {player.predictions.total === 0
              ? "Playback waits at each comparison for your prediction."
              : `${player.predictions.right} of ${player.predictions.total} predictions right in this run.`}
          </p>
        )}
      </div>

      <div className="space-y-5">
        <section className="panel overflow-hidden">
          <h3 className="px-4 pb-2 pt-4">Pseudocode</h3>
          <ol className="overflow-x-auto pb-3 font-mono text-[13px] leading-6">
            {pseudocode.map((line, i) => (
              <li
                key={i}
                aria-current={i === step.line ? "step" : undefined}
                className="w-max min-w-full whitespace-pre px-4 aria-[current]:bg-marker aria-[current]:font-bold aria-[current]:text-marker-ink"
              >
                {line}
              </li>
            ))}
          </ol>
        </section>
        <section className="panel p-4">
          <h3 className="sr-only">Operation counts</h3>
          <dl className="space-y-1">
            {counts.map(([name, value]) => (
              <div key={name} className="flex justify-between">
                <dt>{name}</dt>
                <dd className="font-mono font-bold tabular-nums" data-testid={name}>
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          {countNote && <p className="mt-2 text-sm text-muted">{countNote}</p>}
        </section>
        <section className="px-4">
          <h3 className="sr-only">Key</h3>
          <ul className="space-y-1 text-sm">
            {legend.map(({ key, swatch, text }) => (
              <li key={key} className="flex items-center gap-2">
                {swatch}
                {text}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

export function PredictToggle({ checked, onChange }: { checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex w-fit cursor-pointer items-center gap-3">
      <input type="checkbox" className="size-5 accent-ink" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        <strong>Ask me to predict</strong> <span className="text-muted">the result of each comparison</span>
      </span>
    </label>
  );
}
