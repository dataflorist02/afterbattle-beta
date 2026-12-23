/**
 * The goals of the week in words and shares (spec 27, spec 38 stage 3): shared by Goals and
 * Overview. The rules themselves come from Rust (`get_weekly_report`).
 */
import type { UiKey } from "../i18n/ui";
import type { Language, WeeklyGoal } from "../types";
import { formatNumber, formatPercent } from "./format";

type Translate = (key: UiKey, params?: Record<string, string | number>) => string;

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** The week's value against the target, without an upper limit; 0 without a value. */
export function goalRatio(goal: WeeklyGoal): number {
  return goal.current === null || goal.target <= 0 ? 0 : Math.max(0, goal.current / goal.target);
}

/** How far a weekly goal is, 0–1 (an achieved goal is full). */
export function goalProgress(goal: WeeklyGoal): number {
  return goal.state === "achieved" ? 1 : Math.min(1, goalRatio(goal));
}

/** "9–15 listopada" / "9–15 November" (the end is the Sunday before the exclusive week end). */
export function weekRange(start: number, end: number, language: Language): string {
  const locale = language === "pl" ? "pl-PL" : "en-GB";
  const last = new Date(Math.min(end, start + WEEK_MS) - 1);
  const first = new Date(start);
  const day = new Intl.DateTimeFormat(locale, { day: "numeric" });
  const dayMonth = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long" });
  return first.getMonth() === last.getMonth()
    ? `${day.format(first)}–${dayMonth.format(last)}`
    : `${dayMonth.format(first)} – ${dayMonth.format(last)}`;
}

export function goalValue(goal: WeeklyGoal, value: number | null, language: Language): string {
  return goal.kind === "survival" ? formatPercent(value, language) : formatNumber(value, language);
}

export function goalTitle(
  goal: WeeklyGoal,
  tank: string,
  language: Language,
  tr: Translate,
): string {
  const target = goalValue(goal, goal.target, language);
  if (goal.kind === "survival") return tr("weeklyGoalSurvival", { target });
  if (goal.kind === "xp") return tr("weeklyGoalXp", { target });
  return tr("weeklyGoalTank", { tank, target });
}

/**
 * The goal closest to completion (spec 33 §3, spec 38 stage 3), the hot spot of Goals: the open
 * weekly goal (not achieved, not too few battles) with the largest share.
 */
export function closestGoal(goals: readonly WeeklyGoal[]): WeeklyGoal["kind"] | null {
  const open = goals.filter((goal) => goal.state !== "achieved" && goal.state !== "too_few");
  open.sort((a, b) => goalProgress(b) - goalProgress(a));
  return open[0]?.kind ?? null;
}
