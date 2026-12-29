"use client";

import { useEffect, useEffectEvent, useState } from "react";
import type { Step } from "./types";

export const SPEEDS = [0.5, 1, 2, 4] as const;
const BASE_DELAY_MS = 1100;

interface Options {
  /** Playback stops while false, for example when the panel is hidden. */
  active: boolean;
  /** Pause at every step that has a prediction until it is answered. */
  predict: boolean;
  onFinish: () => void;
}

/** Playback for any list of steps. Mount it with a new `key` when the frames change. */
export function usePlayer<S extends Step>(frames: readonly S[], { active, predict, onFinish }: Options) {
  const [index, setIndex] = useState(0);
  const [wantsPlay, setWantsPlay] = useState(false);
  const [speed, setSpeed] = useState<number>(1);
  const [answers, setAnswers] = useState<Readonly<Record<number, number>>>({});

  const last = frames.length - 1;
  const frame = frames[index]!;
  const waiting = predict && frame.prediction !== undefined && !(index in answers);
  const playing = wantsPlay && active && index < last;

  const go = (to: number) => {
    const next = Math.max(0, Math.min(last, to));
    setIndex(next);
    if (next === last) {
      setWantsPlay(false);
      onFinish();
    }
  };

  const advance = useEffectEvent(() => go(index + 1));
  // Depends only on playback state, so unrelated re-renders do not restart the timer.
  useEffect(() => {
    if (!playing || waiting) return;
    const timer = setTimeout(() => advance(), BASE_DELAY_MS / speed);
    return () => clearTimeout(timer);
  }, [playing, waiting, index, speed]);

  const results = Object.entries(answers).map(([i, choice]) => frames[Number(i)]?.prediction?.answer === choice);

  return {
    frame,
    index,
    last,
    playing,
    waiting,
    speed,
    setSpeed,
    moveMs: Math.min(300, (BASE_DELAY_MS / speed) * 0.6),
    canNext: index < last && !waiting,
    canBack: index > 0,
    answer: answers[index],
    predictions: { right: results.filter(Boolean).length, total: results.length },
    predictNow: (choice: number) => setAnswers((a) => (index in a ? a : { ...a, [index]: choice })),
    toggle: () => {
      if (playing) return setWantsPlay(false);
      if (index === last) setIndex(0);
      setWantsPlay(true);
    },
    next: () => {
      setWantsPlay(false);
      if (!waiting) go(index + 1);
    },
    back: () => {
      setWantsPlay(false);
      setIndex((i) => Math.max(0, i - 1));
    },
    seek: (to: number) => {
      setWantsPlay(false);
      go(to);
    },
    reset: () => {
      setWantsPlay(false);
      setIndex(0);
      setAnswers({});
    },
  };
}

export type Player = ReturnType<typeof usePlayer<Step>>;
