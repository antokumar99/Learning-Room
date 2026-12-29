"use client";

import { useState } from "react";
import { MAX_ABS, parseArray, type ArrayPreset } from "@/modules/dsa/array-input";

interface Props<P extends ArrayPreset> {
  values: readonly number[];
  maxLength: number;
  presets: readonly P[];
  makeRandom: () => number[];
  onLoad: (values: readonly number[], preset?: P) => void;
}

/** Lets the student type, generate or pick an array. Only valid arrays reach `onLoad`. */
export function ArrayForm<P extends ArrayPreset>({ values, maxLength, presets, makeRandom, onLoad }: Props<P>) {
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = (next: readonly number[], preset?: P) => {
    setDraft(null);
    setError(null);
    onLoad(next, preset);
  };

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const parsed = parseArray(draft ?? values.join(", "), maxLength);
        if (parsed.ok) load(parsed.values);
        else setError(parsed.error);
      }}
    >
      <label htmlFor="array-input" className="font-semibold">
        Your array
      </label>
      <p id="array-help" className="text-sm text-muted">
        Up to {maxLength} whole numbers from -{MAX_ABS} to {MAX_ABS}, separated by commas.
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <input
          id="array-input"
          className="field min-w-56 flex-1 font-mono sm:max-w-md"
          value={draft ?? values.join(", ")}
          onChange={(e) => setDraft(e.target.value)}
          autoComplete="off"
          aria-describedby={error ? "array-help array-error" : "array-help"}
          aria-invalid={error !== null}
        />
        <button type="submit" className="btn btn-primary">
          Use this array
        </button>
        <button type="button" className="btn" onClick={() => load(makeRandom())}>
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
        {presets.map((p) => (
          <button key={p.label} type="button" className="link min-h-9 cursor-pointer" onClick={() => load(p.values, p)}>
            {p.label}
          </button>
        ))}
      </div>
    </form>
  );
}
