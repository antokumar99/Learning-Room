"use client";

import { useMemo, useState } from "react";
import { ArrayForm } from "@/components/learning/ArrayForm";
import { PredictToggle, SimulationLayout } from "@/components/learning/SimulationLayout";
import { usePlayer } from "@/engine/simulation/usePlayer";
import { randomArray } from "../array-input";
import { MAX_LENGTH, PSEUDOCODE, simulate, type AlgorithmId } from "./algorithms";
import { PRESETS } from "./presets";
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
  const [predict, setPredict] = useState(false);

  return (
    <div className="space-y-5">
      <ArrayForm
        values={input}
        maxLength={MAX_LENGTH}
        presets={PRESETS}
        makeRandom={() => randomArray(input.length || START.length, Math.random)}
        onLoad={setInput}
      />
      <PredictToggle checked={predict} onChange={setPredict} />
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

  const legend = LEGEND.filter(({ state }) => {
    if (state === "min") return algorithm === "selection";
    if (state === "ordered") return algorithm === "insertion" || algorithm === "merge";
    return true;
  }).map(({ state, text }) => ({
    key: state,
    text,
    swatch: (
      <>
        <span className="size-4 rounded-sm" style={{ background: `var(--bar-${state})` }} />
        <span className="w-3 text-center font-bold sm:hidden">{SYMBOL[state]}</span>
      </>
    ),
  }));

  return (
    <SimulationLayout
      player={player}
      step={frame}
      predict={predict}
      pseudocode={PSEUDOCODE[algorithm]}
      counts={[
        ["Comparisons", frame.counters.comparisons],
        ["Swaps", frame.counters.swaps],
        ["Array writes", frame.counters.writes],
      ]}
      countNote={algorithm === "merge" ? "Buffer writes are not counted here." : "A swap counts as two writes."}
      legend={legend}
    >
      <SortStage frame={frame} auxLabel={AUX_LABEL[algorithm]} moveMs={player.moveMs} />
    </SimulationLayout>
  );
}
