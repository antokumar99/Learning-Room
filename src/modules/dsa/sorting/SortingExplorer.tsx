"use client";

import { useMemo, useState } from "react";
import { PlaybackControls } from "@/components/learning/PlaybackControls";
import { usePlayer } from "@/engine/simulation/usePlayer";
import { PSEUDOCODE, simulate, type AlgorithmId } from "./algorithms";
import { MAX_ABS, MAX_LENGTH, PRESETS, parseArray, randomArray } from "./input";
import { LEGEND, SYMBOL, SortStage } from "./SortStage";

const START = [23, 9, 31, 14, 27, 5, 18];
const AUX_LABEL: Partial<Record<AlgorithmId, string>> = { insertion: "Key", merge: "Buffer" };

interface Props {
  algorithm: AlgorithmId;
  active: boolean;
  onFinish: () => void;
}

export function SortingExplorer({ algorithm, active, onFinish }: Props) {
  const [input, setInput] = useState<readonly number[]>(START);
  const [draft, setDraft] = useState(START.join(", "));
  const [error, setError] = useState<string | null>(null);
  const [predict, setPredict] = useState(false);

  const load = (values: readonly number[]) => {
    setInput([...values]);
    setDraft(values.join(", "));
    setError(null);
  };

  return (
    <div className="space-y-5">
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          const parsed = parseArray(draft);
          if (parsed.ok) load(parsed.values);
          else setError(parsed.error);
        }}
      >
        <label htmlFor="array-input" className="font-semibold">
          Your array
        </label>
        <p id="array-help" className="text-sm text-muted">
          Up to {MAX_LENGTH} whole numbers from -{MAX_ABS} to {MAX_ABS}, separated by commas.
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <input
            id="array-input"
            className="field min-w-56 flex-1 font-mono sm:max-w-md"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            autoComplete="off"
            aria-describedby={error ? "array-help array-error" : "array-help"}
            aria-invalid={error !== null}
          />
          <button type="submit" className="btn btn-primary">
            Use this array
          </button>
          <button type="button" className="btn" onClick={() => load(randomArray(input.length || 7, Math.random))}>
            Random
          </button>
        </div>
        {error && (
          <p id="array-error" role="alert" className="mt-2 font-semibold text-bad">
            {error}
          </p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1">
          <span className="text-muted">Try:</span>
          {PRESETS.map((p) => (
            <button key={p.label} type="button" className="link min-h-9 cursor-pointer" onClick={() => load(p.values)}>
              {p.label}
            </button>
          ))}
        </div>
      </form>

      <label className="flex w-fit cursor-pointer items-center gap-3">
        <input type="checkbox" className="size-5 accent-ink" checked={predict} onChange={(e) => setPredict(e.target.checked)} />
        <span>
          <strong>Ask me to predict</strong> <span className="text-muted">the result of each comparison</span>
        </span>
      </label>

      <Run
        key={`${algorithm}:${input.join()}`}
        algorithm={algorithm}
        input={input}
        predict={predict}
        active={active}
        onFinish={onFinish}
      />
    </div>
  );
}

function Run({ algorithm, input, predict, active, onFinish }: Props & { input: readonly number[]; predict: boolean }) {
  const frames = useMemo(() => simulate(algorithm, input), [algorithm, input]);
  const player = usePlayer(frames, { active, predict, onFinish });
  const { frame } = player;
  const prediction = predict ? frame.prediction : undefined;
  const answered = player.answer !== undefined;

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.target !== e.currentTarget) return;
    const action = { ArrowRight: player.next, ArrowLeft: player.back, " ": player.toggle, Home: player.reset }[e.key];
    if (!action) return;
    e.preventDefault();
    action();
  };

  const counts = [
    ["Comparisons", frame.counters.comparisons],
    ["Swaps", frame.counters.swaps],
    ["Array writes", frame.counters.writes],
  ] as const;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_19rem]">
      <div className="panel p-4 sm:p-6">
        <div tabIndex={0} role="group" aria-label="Simulation. Use the arrow keys to step and space to play." onKeyDown={onKeyDown}>
          <SortStage frame={frame} auxLabel={AUX_LABEL[algorithm]} moveMs={player.moveMs} />
        </div>
        <div className="my-4 min-h-28 border-l-4 border-marker pl-4">
          <p className="text-lg" aria-live={player.playing ? "off" : "polite"} data-testid="step-text">
            {frame.description}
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
            {PSEUDOCODE[algorithm].map((line, i) => (
              <li
                key={i}
                aria-current={i === frame.line ? "step" : undefined}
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
          <p className="mt-2 text-sm text-muted">
            {algorithm === "merge" ? "Buffer writes are not counted here." : "A swap counts as two writes."}
          </p>
        </section>
        <section className="px-4">
          <h3 className="sr-only">Colour key</h3>
          <ul className="space-y-1 text-sm">
            {LEGEND.filter(({ state }) => {
              if (state === "min") return algorithm === "selection";
              if (state === "ordered") return algorithm === "insertion" || algorithm === "merge";
              return true;
            }).map(({ state, text }) => (
              <li key={state} className="flex items-center gap-2">
                <span className="size-4 rounded-sm" style={{ background: `var(--bar-${state})` }} />
                <span className="w-3 text-center font-bold sm:hidden">{SYMBOL[state]}</span>
                {text}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
