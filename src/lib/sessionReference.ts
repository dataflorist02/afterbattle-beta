/**
 * One damage reference for the Session screen (E5-ui §4). Rules follow the backend insights (D7,
 * `session_insights.rs`): a tank counts with 30 or more baseline battles, the compared session
 * needs 3 or more battles.
 */
import type { SessionBaselineComparison } from "../types";

export const MIN_BASELINE_BATTLES = 30;
export const MIN_SESSION_BATTLES = 3;

export type ReferenceState = "ready" | "session_too_small" | "baseline_too_small" | "no_data";

export interface SessionDamageReference {
  /** Session damage on the compared tanks, weighted by their session battles. */
  current: number | null;
  /** The player's earlier damage on the same tanks, with the same weights. */
  baseline: number | null;
  /** Whole percent, signed; null unless `state` is "ready". */
  change: number | null;
  /** Session battles on the compared tanks. */
  sessionBattles: number;
  /** Smallest baseline among the session's tanks (for "12 of 30"). */
  baselineBattles: number;
  /** Tanks that entered the comparison. */
  vehicles: number;
  state: ReferenceState;
}

export function sessionDamageReference(
  comparison: SessionBaselineComparison | null,
): SessionDamageReference {
  const empty: SessionDamageReference = {
    current: null,
    baseline: null,
    change: null,
    sessionBattles: 0,
    baselineBattles: 0,
    vehicles: 0,
    state: "no_data",
  };
  if (!comparison || comparison.vehicles.length === 0) return empty;
  let current = 0;
  let baseline = 0;
  let weight = 0;
  let vehicles = 0;
  let smallest = Number.POSITIVE_INFINITY;
  for (const vehicle of comparison.vehicles) {
    const reference = vehicle.baseline.averageDamage;
    smallest = Math.min(smallest, reference.eligibleBattles);
    const battles = vehicle.sessionMetricBattles?.damage ?? vehicle.sessionEligibleBattles;
    const own = vehicle.damage.currentValue;
    if (
      reference.value === null ||
      reference.eligibleBattles < MIN_BASELINE_BATTLES ||
      own === null ||
      battles <= 0
    )
      continue;
    current += own * battles;
    baseline += reference.value * battles;
    weight += battles;
    vehicles += 1;
  }
  const baselineBattles = Number.isFinite(smallest) ? smallest : 0;
  if (vehicles === 0) {
    const anyBaseline = comparison.vehicles.some(
      (vehicle) => vehicle.baseline.averageDamage.eligibleBattles >= MIN_BASELINE_BATTLES,
    );
    return {
      ...empty,
      baselineBattles,
      state: anyBaseline ? "session_too_small" : "baseline_too_small",
    };
  }
  const result = {
    current: current / weight,
    baseline: baseline / weight,
    change: null,
    sessionBattles: weight,
    baselineBattles,
    vehicles,
  };
  if (weight < MIN_SESSION_BATTLES) return { ...result, state: "session_too_small" };
  const change = result.baseline > 0 ? Math.round((result.current / result.baseline - 1) * 100) : 0;
  return { ...result, change, state: "ready" };
}

/**
 * The tank whose damage in the session differs most from the player's own average on it (spec 38,
 * 2C), with enough battles on both sides; null when there is none, or no difference at all.
 */
export function largestTankDifference(
  comparison: SessionBaselineComparison | null,
): { percent: number; vehicleKey: string | null; tankName: string | null } | null {
  let largest = null as ReturnType<typeof largestTankDifference>;
  for (const vehicle of comparison?.vehicles ?? []) {
    const { value: own, eligibleBattles } = vehicle.baseline.averageDamage;
    const current = vehicle.damage.currentValue;
    const battles = vehicle.sessionMetricBattles?.damage ?? vehicle.sessionEligibleBattles;
    if (own === null || own <= 0 || current === null) continue;
    if (eligibleBattles < MIN_BASELINE_BATTLES || battles < MIN_SESSION_BATTLES) continue;
    const percent = Math.round((current / own - 1) * 100);
    if (Math.abs(percent) > Math.abs(largest?.percent ?? 0))
      largest = { percent, vehicleKey: vehicle.vehicleKey, tankName: vehicle.tankName };
  }
  return largest;
}
