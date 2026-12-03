import { describe, expect, it } from "vitest";
import {
  FULL_HEAT_PERCENT,
  STEEL_HOT_PERCENT,
  STEEL_STATES,
  USUAL_PERCENT,
  heatAgainst,
  heatOf,
  heatProps,
  steelState,
} from "./ember";

describe("temperature against the player's own average (spec 33 §2)", () => {
  it("keeps the thresholds of the spec: ±5% as usual, full heat at ±30%", () => {
    expect(USUAL_PERCENT).toBe(5);
    expect(FULL_HEAT_PERCENT).toBe(30);
  });

  it("is as usual strictly inside ±5%", () => {
    for (const change of [0, 4.99, -4.99, 2, -3])
      expect(heatOf(change), String(change)).toEqual({
        temperature: "usual",
        intensity: 0,
        change,
      });
  });

  it("is warmer from +5% and cooler from −5%, at the lowest intensity on the boundary", () => {
    expect(heatOf(5)).toEqual({ temperature: "warmer", intensity: 0, change: 5 });
    expect(heatOf(-5)).toEqual({ temperature: "cooler", intensity: 0, change: -5 });
  });

  it("grows linearly up to ±30% and stays there beyond it", () => {
    expect(heatOf(17.5)?.intensity).toBeCloseTo(0.5);
    expect(heatOf(-17.5)?.intensity).toBeCloseTo(0.5);
    expect(heatOf(30)?.intensity).toBe(1);
    expect(heatOf(-30)?.intensity).toBe(1);
    expect(heatOf(29.99)?.intensity).toBeLessThan(1);
    expect(heatOf(80)).toEqual({ temperature: "warmer", intensity: 1, change: 80 });
    expect(heatOf(-95)).toEqual({ temperature: "cooler", intensity: 1, change: -95 });
  });

  it("has no temperature without a comparison", () => {
    for (const change of [null, undefined, Number.NaN, Number.POSITIVE_INFINITY])
      expect(heatOf(change)).toBeNull();
  });

  it("compares a value with the player's own average, never with a missing or zero one", () => {
    expect(heatAgainst(1_050, 1_000)?.temperature).toBe("warmer");
    expect(heatAgainst(950, 1_000)?.temperature).toBe("cooler");
    expect(heatAgainst(1_049, 1_000)?.temperature).toBe("usual");
    expect(heatAgainst(951, 1_000)?.temperature).toBe("usual");
    expect(heatAgainst(1_300, 1_000)?.intensity).toBe(1);
    expect(heatAgainst(1_000, 0)).toBeNull();
    expect(heatAgainst(1_000, null)).toBeNull();
    expect(heatAgainst(null, 1_000)).toBeNull();
  });

  it("hands the temperature to CSS as an attribute and the intensity as a custom property", () => {
    expect(heatProps(heatOf(17.5))).toEqual({
      "data-temp": "warmer",
      style: { "--heat": "0.5" },
    });
    expect(heatProps(heatOf(0))).toEqual({ "data-temp": "usual", style: { "--heat": "0" } });
    expect(heatProps(null)).toEqual({});
  });
});

describe("the session card's state of steel (spec 36 B8)", () => {
  it("keeps the seven states and their thresholds", () => {
    expect(STEEL_STATES).toEqual(["glowing", "hot", "warm", "clean", "cool", "frosted", "frozen"]);
    expect(STEEL_HOT_PERCENT).toBe(15);
    expect(USUAL_PERCENT).toBe(5);
    expect(FULL_HEAT_PERCENT).toBe(30);
  });

  it.each([
    [300, "glowing"],
    [30, "glowing"],
    [29.99, "hot"],
    [15, "hot"],
    [14.99, "warm"],
    [5, "warm"],
    [4.99, "clean"],
    [0, "clean"],
    [-4.99, "clean"],
    [-5, "cool"],
    [-14.99, "cool"],
    [-15, "frosted"],
    [-29.99, "frosted"],
    [-30, "frozen"],
    [-95, "frozen"],
  ] as const)("a session at %s%% is %s", (change, state) => {
    expect(steelState(heatOf(change))).toBe(state);
  });

  it("is clean steel without a temperature (no reference, or fewer than three battles)", () => {
    expect(steelState(null)).toBe("clean");
  });

  it("keeps the word in three steps: every state says warmer, as usual or cooler", () => {
    const word = (change: number) => heatOf(change)?.temperature;
    for (const change of [5, 14.99, 15, 29.99, 30, 80]) expect(word(change)).toBe("warmer");
    for (const change of [-4.99, 0, 4.99]) expect(word(change)).toBe("usual");
    for (const change of [-5, -15, -30, -80]) expect(word(change)).toBe("cooler");
  });
});
