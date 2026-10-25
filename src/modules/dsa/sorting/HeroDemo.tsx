"use client";

import { useEffect, useState } from "react";
import { simulate } from "./algorithms";
import { SortStage } from "./SortStage";

const FRAMES = simulate("insertion", [23, 9, 31, 14, 27, 5]);

export function HeroDemo() {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const atEnd = index === FRAMES.length - 1;

  useEffect(() => {
    if (!playing || atEnd) return;
    const timer = setTimeout(() => setIndex(index + 1), 900);
    return () => clearTimeout(timer);
  }, [playing, atEnd, index]);

  const running = playing && !atEnd;
  const frame = FRAMES[index]!;
  return (
    <section aria-label="Insertion sort example" className="panel p-5">
      <SortStage frame={frame} auxLabel="Key" moveMs={300} />
      <p className="mt-3 min-h-14 text-lg">{index === 0 ? "Insertion sort on six values." : frame.description}</p>
      <button
        type="button"
        className="btn mt-2"
        onClick={() => {
          if (atEnd) setIndex(0);
          setPlaying(!running);
        }}
      >
        {running ? "Pause" : atEnd ? "Play again" : "Play the example"}
      </button>
    </section>
  );
}
