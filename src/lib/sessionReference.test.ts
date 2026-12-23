import { describe, expect, it } from "vitest";
import type { SessionBaselineComparison } from "../types";
import { largestTankDifference, sessionDamageReference } from "./sessionReference";

type Vehicle = {
  id: number;
  name: string;
  sessionDamage: number;
  sessionBattles: number;
  baseline: number | null;
  baselineBattles: number;
};

/** Synthetic comparison shaped like `get_session_baseline_comparison` (only the read fields). */
function comparison(
  vehicles: Vehicle[],
  insights: { state: string; signals?: { vehicleId: number; deltaValue: number }[] },
): SessionBaselineComparison {
  return {
    vehicles: vehicles.map((vehicle) => ({
      vehicleId: vehicle.id,
      tankName: vehicle.name,
      sessionEligibleBattles: vehicle.sessionBattles,
      sessionMetricBattles: { wn8: 0, damage: vehicle.sessionBattles, survival: 0, assist: 0 },
      baseline: {
        averageDamage: {
          value: vehicle.baseline,
          eligibleBattles: vehicle.baselineBattles,
          candidateBattles: vehicle.baselineBattles,
        },
      },
      damage: { currentValue: vehicle.sessionDamage, baselineValue: vehicle.baseline },
    })),
    insights: {
      version: "session-deviation-v1",
      state: insights.state,
      unavailableReason: null,
      summaries: (insights.signals ?? []).map((signal) => ({
        vehicleId: signal.vehicleId,
        tankName: vehicles.find((vehicle) => vehicle.id === signal.vehicleId)?.name ?? null,
        strongestPositive: null,
        strongestNegative: {
          metric: "damage",
          direction: "negative",
          deltaValue: signal.deltaValue,
        },
        supportingSignals: [],
      })),
    },
  } as unknown as SessionBaselineComparison;
}

// The author's case (2026-11-13), synthetic: 8 battles spread over four tanks, two on each, so no
// tank reaches the 3 session battles of a per-tank insight; 1 528 damage against 3 244.
const spread: Vehicle[] = [101, 102, 103, 104].map((id, index) => ({
  id,
  name: `Synth ${index + 1}`,
  sessionDamage: 1528,
  sessionBattles: 2,
  baseline: 3244,
  baselineBattles: 100,
}));

describe("session damage reference (hero card and insights share it)", () => {
  it("weights each tank's session and baseline damage by its session battles", () => {
    const reference = sessionDamageReference(
      comparison(
        [
          { ...spread[0], sessionDamage: 2000, baseline: 2500, sessionBattles: 3 },
          { ...spread[1], sessionDamage: 1000, baseline: 1500, sessionBattles: 1 },
        ],
        { state: "available" },
      ),
    );
    expect(reference.current).toBe(1750);
    expect(reference.baseline).toBe(2250);
    expect(reference.change).toBe(-22);
    expect(reference.sessionBattles).toBe(4);
    expect(reference.vehicles).toBe(2);
    expect(reference.state).toBe("ready");
  });

  it("leaves out tanks with fewer than 30 baseline battles and says why when none is left", () => {
    const reference = sessionDamageReference(
      comparison([{ ...spread[0], baselineBattles: 12 }], { state: "insufficient_baseline" }),
    );
    expect(reference.baseline).toBeNull();
    expect(reference.change).toBeNull();
    expect(reference.state).toBe("baseline_too_small");
    expect(reference.baselineBattles).toBe(12);
  });

  it("needs 3 session battles on the compared tanks", () => {
    const reference = sessionDamageReference(
      comparison([{ ...spread[0], sessionBattles: 2 }], { state: "insufficient_session" }),
    );
    expect(reference.state).toBe("session_too_small");
    expect(reference.change).toBeNull();
  });

  it("has no reference without a comparison", () => {
    expect(sessionDamageReference(null).state).toBe("no_data");
  });
});

describe("the tank with the largest difference (spec 38, 2C)", () => {
  const tank = (id: number, sessionDamage: number, over: Partial<Vehicle> = {}): Vehicle => ({
    id,
    name: `Tank ${id}`,
    baseline: 2_000,
    baselineBattles: 30,
    sessionBattles: 3,
    sessionDamage,
    ...over,
  });
  const largest = (...vehicles: Vehicle[]) =>
    largestTankDifference(comparison(vehicles, { state: "available" }))?.percent ?? null;

  it("names the largest difference, up or down, in whole percent", () => {
    expect(largest(tank(101, 2_300), tank(102, 1_500))).toBe(-25);
    expect(largest(tank(101, 2_700), tank(102, 1_500))).toBe(35);
  });

  it("needs 3 battles in the session and 30 before it", () => {
    expect(largest(tank(101, 2_600, { sessionBattles: 2 }))).toBeNull();
    expect(largest(tank(101, 2_600, { baselineBattles: 29 }))).toBeNull();
    expect(largest(tank(101, 2_600))).toBe(30);
  });

  it("is absent without a comparison and without a difference", () => {
    expect(largestTankDifference(null)).toBeNull();
    expect(largest(tank(101, 2_004))).toBeNull();
  });
});
