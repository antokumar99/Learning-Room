"use client";

import { useMemo, useState } from "react";
import { ArrayForm } from "@/components/learning/ArrayForm";
import { PredictToggle, SimulationLayout } from "@/components/learning/SimulationLayout";
import { usePlayer } from "@/engine/simulation/usePlayer";
import { MAX_ABS, parseArray, randomArray } from "../array-input";
import { MAX_LENGTH, PSEUDOCODE, isSorted, needsSorted, simulateSearch, type SearchId } from "./algorithms";
import { SEARCH_PRESETS } from "./presets";
import { LEGEND, SearchStage, Swatch } from "./SearchStage";

const START = SEARCH_PRESETS[0]!;
const ascending = (values: readonly number[]) => [...values].sort((a, b) => a - b);

interface Props {
  algorithm: SearchId;
  active: boolean;
  onFinish: () => void;
}

export function SearchExplorer({ algorithm, active, onFinish }: Props) {
  const [values, setValues] = useState(START.values);
  const [target, setTarget] = useState(START.target);
  const [targetDraft, setTargetDraft] = useState<string | null>(null);
  const [predict, setPredict] = useState(false);
  const blocked = needsSorted(algorithm) && !isSorted(values);

  const parsedTarget = targetDraft === null ? null : parseArray(targetDraft, 1);
  const targetError = parsedTarget !== null && !(parsedTarget.ok && parsedTarget.values.length === 1);

  const changeTarget = (text: string) => {
    setTargetDraft(text);
    const parsed = parseArray(text, 1);
    const value = parsed.ok ? parsed.values[0] : undefined;
    if (value !== undefined) setTarget(value);
  };

  return (
    <div className="space-y-5">
      <ArrayForm
        values={values}
        maxLength={MAX_LENGTH}
        presets={SEARCH_PRESETS}
        makeRandom={() => ascending(randomArray(values.length || START.values.length, Math.random, 1, 75))}
        onLoad={(next, preset) => {
          setValues(next);
          if (!preset) return;
          setTarget(preset.target);
          setTargetDraft(null);
        }}
      />
      <div>
        <label className="flex w-fit items-center gap-3 font-semibold">
          Look for
          <input
            className="field w-24 font-mono font-normal"
            value={targetDraft ?? String(target)}
            onChange={(e) => changeTarget(e.target.value)}
            autoComplete="off"
            aria-invalid={targetError}
            aria-describedby={targetError ? "target-error" : undefined}
          />
        </label>
        {targetError && (
          <p id="target-error" role="alert" className="mt-2 font-semibold text-bad">
            Enter one whole number from -{MAX_ABS} to {MAX_ABS}. Still looking for {target}.
          </p>
        )}
      </div>
      <PredictToggle checked={predict} onChange={setPredict} />
      {blocked ? (
        <section className="panel p-6" aria-label="Values are not sorted">
          <p className="text-lg font-semibold">These values are not sorted, so halving would not work.</p>
          <p className="mt-1 max-w-prose text-muted">
            One comparison can only rule out a whole side when everything on that side is known to be smaller, or larger.
          </p>
          <button type="button" className="btn btn-primary mt-4" onClick={() => setValues(ascending(values))}>
            Sort the values
          </button>
        </section>
      ) : (
        <Run
          key={`${algorithm}:${target}:${values.join()}`}
          algorithm={algorithm}
          values={values}
          target={target}
          predict={predict}
          active={active}
          onFinish={onFinish}
        />
      )}
    </div>
  );
}

function Run({ algorithm, values, target, predict, active, onFinish }: Props & { values: readonly number[]; target: number; predict: boolean }) {
  const frames = useMemo(() => simulateSearch(algorithm, values, target), [algorithm, values, target]);
  const player = usePlayer(frames, { active, predict, onFinish });
  const { frame } = player;
  return (
    <SimulationLayout
      player={player}
      step={frame}
      predict={predict}
      pseudocode={PSEUDOCODE[algorithm]}
      counts={[
        ["Values checked", frame.checks],
        ["Values in the array", values.length],
      ]}
      legend={LEGEND.map(({ state, text }) => ({ key: state, text, swatch: <Swatch state={state} /> }))}
    >
      <SearchStage
        frame={frame}
        values={values}
        target={target}
        showEnd={algorithm === "lower"}
        single={algorithm === "linear"}
        moveMs={player.moveMs}
      />
    </SimulationLayout>
  );
}
