/**
 * Layers of Żar (spec 33): the breath of the one hot spot, the sweep over a new thing, the heat
 * behind a changed number and the flash of a completed goal. All are spans hidden from readers;
 * only their opacity and transform move (base.css). The sparks over a warmer session card are
 * gone since spec 36 B8: the card is a plate of steel (SteelCard.tsx).
 */
import { useEffect } from "react";
import type { ReactNode } from "react";
import { useLanguage } from "../i18n/language";
import type { UiKey } from "../i18n/ui";
import type { Heat, Temperature } from "../lib/ember";

export const TEMPERATURE_KEYS: Record<Temperature, UiKey> = {
  warmer: "tempWarmer",
  usual: "tempUsual",
  cooler: "tempCooler",
};

/** "cieplej niż zwykle" / "jak zwykle" / "chłodniej niż zwykle": the color said in words. */
export function TemperatureWord({ heat }: { heat: Heat | null }) {
  const { tr } = useLanguage();
  if (!heat) return null;
  return <span className="temp-word">{tr(TEMPERATURE_KEYS[heat.temperature])}</span>;
}

/**
 * The breath of the hot spot (author, 22.11: no frame). Inside the main number (`ember-figure`)
 * it carries the number's `text` and draws a soft glow of the same shape behind it; only its
 * opacity breathes. Without text (the Damast spark) it is the round dot's glow.
 */
export function EmberBreath({ text }: { text?: string }) {
  return <span className="ember-breath" aria-hidden="true" data-text={text} />;
}

/**
 * The main number of a place; when the place is the hot spot it glows (author, 22.11): ember
 * core, with the breathing glow of its own text behind it. `children` follow the text (e.g. the
 * heat of a changed number).
 */
export function EmberNumber({
  hot,
  className,
  text,
  children,
}: {
  hot: boolean;
  className: string;
  text: string;
  children?: ReactNode;
}) {
  return (
    <span className={hot ? `${className} ember-figure` : className}>
      {text}
      {hot && <EmberBreath text={text} />}
      {children}
    </span>
  );
}

/** One pass of a bright band and an edge that cools; the parent carries `ember-swept`. */
export function EmberSweep() {
  return (
    <>
      <span className="ember-sweep" aria-hidden="true" />
      <span className="ember-edge" aria-hidden="true" />
    </>
  );
}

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
 *
 * Spec 36 B8: a second mark, `data-hidden`, is set only while the document is hidden (the
 * window minimised or covered). The session card's pulse and glints pause on that one: they run
 * while the window is visible, also without the focus.
 */
export function useWindowBackground(): void {
  useEffect(() => {
    const root = document.documentElement;
    const set = (background: boolean) => {
      if (background) root.dataset.window = "background";
      else delete root.dataset.window;
    };
    const setHidden = () => {
      if (document.visibilityState === "hidden") root.dataset.hidden = "true";
      else delete root.dataset.hidden;
    };
    const onBlur = () => set(true);
    const onFocus = () => set(false);
    const onVisibility = () => {
      set(document.visibilityState === "hidden");
      setHidden();
    };
    setHidden();
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
      set(false);
      delete root.dataset.hidden;
    };
  }, []);
}
