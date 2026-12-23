/**
 * Layers of Żar (spec 33): the heat behind a changed number and the flash of a completed goal.
 * Both are spans hidden from readers;
 * only their opacity and transform move (base.css). The session's temperature is
 * shown by the live background (spec 38, features/live).
 */
import { useEffect } from "react";
import type { UiKey } from "../i18n/ui";
import type { Temperature } from "../lib/ember";

export const TEMPERATURE_KEYS: Record<Temperature, UiKey> = {
  warmer: "tempWarmer",
  usual: "tempUsual",
  cooler: "tempCooler",
};

/** The heat behind a number that just changed; a new `key` starts it again. */
export function EmberHeat() {
  return <span className="ember-heat" aria-hidden="true" />;
}

export function EmberFlash() {
  return <span className="ember-flash" aria-hidden="true" />;
}

/**
 * Marks the page while the app window is in the background (no focus or hidden), which is where
 * it is while the game is played: the breath of the hot spot then stands still. Nothing here
 * looks at the game; the window's own focus is all it knows.
 */
export function useWindowBackground(): void {
  useEffect(() => {
    const root = document.documentElement;
    const set = (background: boolean) => {
      if (background) root.dataset.window = "background";
      else delete root.dataset.window;
    };
    const onBlur = () => set(true);
    const onFocus = () => set(false);
    const onVisibility = () => set(document.visibilityState === "hidden");
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
      set(false);
    };
  }, []);
}
