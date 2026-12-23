/** The numbers and the chart of a Mark of Excellence (spec 38, stage 6). */
import type { Language, MoeBattle, MoeTank } from "../types";
import { NBSP, formatNumber, signedNumber } from "./format";

/** The constants of `src-tauri/src/moe.rs`: a test compares them. */
export const MARK_THRESHOLDS = [65, 85, 95] as const;
export const MARK_CHANGE_BATTLES = 30;
export const MARK_FIRST_TIER = 5;
/** The game's average, as the game's own formula weighs it. */
export const MARK_AVERAGE_BATTLES = 100;

/** "79%"; cut while it counts: 84.98 is not 85, the mark is not there yet. */
export const formatMark = (percent: number) => `${Math.floor(percent)}%`;

/** Whole points of the percent: "+2 pkt", "−1 pkt"; "…" while there is nothing to compare with. */
export function signedPoints(value: number | null, language: Language): string {
  const unit = language === "pl" ? "pkt" : Math.abs(value ?? 0) === 1 ? "pt" : "pts";
  return value === null ? "…" : `${signedNumber(value, language)}${NBSP}${unit}`;
}

/** The points to the next mark, however far; null with all three or with the percent for it. */
export function markMissing(tank: Pick<MoeTank, "marks" | "percent">): number | null {
  const threshold = MARK_THRESHOLDS[tank.marks as 0 | 1 | 2] as number | undefined;
  return threshold !== undefined && threshold > tank.percent ? threshold - tank.percent : null;
}

/** The needed average, or a dash. */
export const neededAverage = (tank: MoeTank, language: Language) =>
  formatNumber(tank.neededAverage, language);

/** The parts of the chart's width: the battles, and the shortest and the longest way ahead. */
const HISTORY = 0.715;
const NEAR = 0.14;
const EDGE = 0.9;
/** One battle ahead; without their number the way is this many battles long. */
const STEP = 0.0034;
const UNKNOWN_BATTLES = 40;
/** A chart of fewer battles keeps the steps of thirty. */
const MIN_STEPS = 30;

export interface MarkPlot {
  /** The marks, from the bottom; 0 to 1 upwards. */
  lines: { percent: number; y: number; next: boolean }[];
  points: { x: number; y: number }[];
  target: { x: number; y: number } | null;
}

/** Where everything on the chart of a mark stands, as shares of its width and height. */
export function markPlot(battles: readonly MoeBattle[], tank: MoeTank): MarkPlot {
  const percents = battles.map((battle) => battle.percent);
  const low = Math.max(0, Math.min(62, Math.min(...percents) - 3));
  const high = Math.max(98, ...percents);
  const y = (percent: number) => (percent - low) / (high - low);
  const step = HISTORY / Math.max(MIN_STEPS, battles.length - 1);
  const points = percents.map((percent, index) => ({ x: index * step, y: y(percent) }));
  const now = points.at(-1)?.x ?? 0;
  const ahead = NEAR + (tank.battlesToNext ?? UNKNOWN_BATTLES) * STEP;
  return {
    lines: MARK_THRESHOLDS.map((percent) => ({
      percent,
      y: y(percent),
      next: percent === tank.next,
    })),
    points,
    target: tank.next === null ? null : { x: Math.min(EDGE, now + ahead), y: y(tank.next) },
  };
}
