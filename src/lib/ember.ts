/**
 * Żar (spec 33 §1–§2): one temperature scale for the whole app. A number is warmer or cooler
 * than the player's own average in its context, never than other players; a direction, not a
 * judgement (D20). The thresholds are shared with the "Jak to działa" texts in Settings.
 */
import type { CSSProperties } from "react";

/** Inside ±5% of the own average a result is "as usual". */
export const USUAL_PERCENT = 5;
/** The intensity grows linearly up to ±30% and stays the same beyond it. */
export const FULL_HEAT_PERCENT = 30;

export type Temperature = "cooler" | "usual" | "warmer";

export interface Heat {
  temperature: Temperature;
  /** 0 on the ±5% boundary (and as usual), 1 from ±30%. */
  intensity: number;
  /** The signed difference from the own average, in percent. */
  change: number;
}

/** Temperature of a difference from the own average, given in percent; null without one. */
export function heatOf(change: number | null | undefined): Heat | null {
  if (change === null || change === undefined || !Number.isFinite(change)) return null;
  const size = Math.abs(change);
  if (size < USUAL_PERCENT) return { temperature: "usual", intensity: 0, change };
  const intensity = Math.min(1, (size - USUAL_PERCENT) / (FULL_HEAT_PERCENT - USUAL_PERCENT));
  return { temperature: change > 0 ? "warmer" : "cooler", intensity, change };
}

/** Temperature of `value` against the player's own `average` (no comparison without one). */
export function heatAgainst(
  value: number | null | undefined,
  average: number | null | undefined,
): Heat | null {
  if (value === null || value === undefined || average === null || average === undefined)
    return null;
  if (!(average > 0) || !Number.isFinite(value)) return null;
  // Rounded to a millionth of a percent, so 1050 against 1000 is exactly +5%.
  return heatOf(Math.round((value / average - 1) * 100 * 1e6) / 1e6);
}

/**
 * The session card as a plate of steel (spec 36 B8): seven states from the session's
 * temperature (mean r − 1). The word stays in three steps (`Heat.temperature`); the states only
 * choose the picture.
 */
export const STEEL_STATES = [
  "glowing",
  "hot",
  "warm",
  "clean",
  "cool",
  "frosted",
  "frozen",
] as const;
export type SteelState = (typeof STEEL_STATES)[number];
/** Between "warm / cool" and "hot / frosted": ±15%. The outer steps start at ±30%. */
export const STEEL_HOT_PERCENT = 15;

/**
 * The state of the session card: glowing from +30%, hot from +15%, warm from +5%, clean steel
 * inside ±5% (and without a temperature), cool from −5%, frosted from −15%, frozen from −30%.
 * A boundary belongs to the state farther from zero, as ±5% does in `heatOf`.
 */
export function steelState(heat: Heat | null): SteelState {
  if (!heat || heat.temperature === "usual") return "clean";
  const size = Math.abs(heat.change);
  const step = size >= FULL_HEAT_PERCENT ? 2 : size >= STEEL_HOT_PERCENT ? 1 : 0;
  return heat.temperature === "warmer"
    ? (["warm", "hot", "glowing"] as const)[step]
    : (["cool", "frosted", "frozen"] as const)[step];
}

/**
 * What CSS needs: the temperature as `data-temp` and the intensity as `--heat` (0–1). The colors
 * come from the ember tokens; the element keeps its temperature with reduced motion as well.
 */
export function heatProps(heat: Heat | null): { "data-temp"?: Temperature; style?: CSSProperties } {
  if (!heat) return {};
  return {
    "data-temp": heat.temperature,
    style: { "--heat": String(Math.round(heat.intensity * 1000) / 1000) } as CSSProperties,
  };
}

/** How much of the temperature a screen's live background shows (spec 38, 2B). */
export const LIVE_SHARE = { running: 1, ended: 0.6, screen: 0.8, none: 0 } as const;
export type LiveShare = keyof typeof LIVE_SHARE;

/**
 * The live background's temperature, −1 (frozen) … 1 (glowing): 0 without data and as usual,
 * then from 0.2 on the ±5% boundary to 1 at ±30%, times the screen's share.
 */
export function liveTemperature(heat: Heat | null, share: LiveShare = "running"): number {
  if (!heat || heat.temperature === "usual" || LIVE_SHARE[share] === 0) return 0;
  const size = (0.2 + 0.8 * heat.intensity) * LIVE_SHARE[share];
  return heat.temperature === "warmer" ? size : -size;
}

/** The one colour of a temperature (a dot, the end of a bar), mixed in oklab (spec 38, 2A). */
export function tempColor(heat: Heat | null): string {
  if (!heat || heat.temperature === "usual") return "var(--temp-steel)";
  return heat.temperature === "warmer"
    ? `color-mix(in oklab, var(--accent) ${Math.round(66 + 34 * heat.intensity)}%, var(--temp-warm))`
    : `color-mix(in oklab, var(--temp-cold) ${Math.round(50 + 50 * heat.intensity)}%, var(--temp-steel))`;
}

/** The one bar of a temperature: steel, only its end is hot or cold (spec 38, 2A). */
export function tempBar(heat: Heat | null, angle = "90deg"): string {
  const usual = !heat || heat.temperature === "usual";
  const steel = usual
    ? "var(--temp-steel) 100%"
    : `var(--temp-steel-mid) ${Math.round(62 - 40 * heat.intensity)}%`;
  return `linear-gradient(${angle}, var(--temp-steel-low), ${steel}, ${tempColor(heat)})`;
}
