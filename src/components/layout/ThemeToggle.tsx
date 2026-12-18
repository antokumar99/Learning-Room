"use client";

import { useSyncExternalStore } from "react";
import { THEME_KEY } from "@/lib/theme-script";

const subscribe = (onChange: () => void) => {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
};

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, () => document.documentElement.dataset.theme, () => "light");
  const next = theme === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      className="btn px-3 text-sm"
      onClick={() => {
        document.documentElement.dataset.theme = next;
        try {
          localStorage.setItem(THEME_KEY, next);
        } catch {
          // The theme still applies to this page.
        }
      }}
    >
      {next === "dark" ? "Dark" : "Light"}
      <span className="max-sm:sr-only">&nbsp;theme</span>
    </button>
  );
}
