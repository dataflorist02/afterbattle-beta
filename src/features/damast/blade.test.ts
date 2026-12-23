/** The blade of a year (spec 38, stage 7): its pattern, its line and its hot spot. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as fx from "../../test/fixtures";
import type { YearBlade } from "../../types";
import {
  BLADE_HEIGHT,
  BLADE_VERSION,
  BLADE_WIDTH,
  WEEKS_WIDTH,
  WEEKS_X,
  bestSpot,
  bladeEdges,
  bladeKey,
  bladePlate,
  fadeFuture,
  hardeningLine,
} from "./blade";
import { DAMAST_VERSION, hashBytes, renderPattern } from "./pattern";
import { DAMAGE_WEIGHT, MIN_TIER_BATTLES, WN8_WEIGHT } from "./stats";

const FIELD = (BLADE_HEIGHT * 940) / WEEKS_WIDTH;
const draw = (blade: YearBlade) =>
  hashBytes(renderPattern(bladePlate(blade), 226, 44, 1, { fieldHeight: FIELD }));

describe("The pattern of a year", () => {
  it("has a zone for every week of the year, a calm one without battles", () => {
    const blade = fx.yearBlade(2026);
    const plate = bladePlate(blade);
    expect([blade.yearWeeks, plate.length]).toEqual([53, 53]);
    const week = blade.weeks.find((item) => item.week === 3)!;
    expect(plate[3]).toMatchObject({
      r: week.result,
      damageRatio: week.damageRatio,
      tier: week.tier,
      damage: week.averageDamage,
      win: false,
    });
    // More than half won: an eye.
    expect(plate[4].win).toBe(true);
    // Week 7 has no battles, week 50 has not come yet.
    for (const index of [7, 50])
      expect(plate[index]).toMatchObject({ r: 1, damageRatio: 1, win: false, damage: null });
  });

  it("is calm where a week has no average to compare with", () => {
    const blade = fx.yearBlade(2026);
    blade.weeks = blade.weeks.map((item) => ({
      ...item,
      result: null,
      damageRatio: null,
      tier: null,
    }));
    expect(bladePlate(blade)[3]).toMatchObject({ r: 1, damageRatio: 1, tier: 8 });
  });

  it.each([10, 52, 53])("is the same picture for the same %i weeks", (weeks) => {
    const blade = fx.yearBlade(2026, weeks);
    expect(draw(blade)).toBe(draw(structuredClone(blade)));
    const other = structuredClone(blade);
    other.weeks[0].result = 1.4;
    expect(draw(other)).not.toBe(draw(blade));
    expect(bladeKey(other)).not.toBe(bladeKey(blade));
  });

  /** A change of the pattern of a year needs a new BLADE_VERSION; the plates have their own. */
  it("keeps the picture of its version, and the plates keep theirs", () => {
    expect([BLADE_VERSION, DAMAST_VERSION]).toEqual(["blade-1", "damast-1"]);
    expect(draw(fx.yearBlade(2026))).toMatchInlineSnapshot(`"4e221cdebc524e4b24b47bd82b1ae1ac"`);
  });

  it("fades into raw steel after the last week that has begun", () => {
    const pixels = new Uint8ClampedArray(100 * 2 * 4).fill(255);
    fadeFuture(pixels, 100, 0.5);
    const alpha = (x: number, y: number) => pixels[(y * 100 + x) * 4 + 3];
    expect([alpha(0, 0), alpha(49, 1), alpha(60, 0), alpha(99, 1)]).toEqual([255, 255, 0, 0]);
    expect(alpha(51, 0)).toBeGreaterThan(alpha(52, 0));
    const whole = new Uint8ClampedArray(100 * 4).fill(255);
    fadeFuture(whole, 100, 1);
    expect([...whole].every((value) => value === 255)).toBe(true);
  });
});

describe("The line of hardening and the hot spot", () => {
  const flat = (result: number, begun = 53): YearBlade => {
    const blade = fx.yearBlade(2026, begun);
    return { ...blade, weeks: blade.weeks.map((item) => ({ ...item, result })) };
  };
  const at = (blade: YearBlade, week: number) => {
    const x = WEEKS_X + ((week + 0.5) * WEEKS_WIDTH) / 53;
    return hardeningLine(blade).find((point) => Math.abs(point.x - x) < 0.01)!;
  };

  it("knows the edges of the blade, to its point", () => {
    expect(bladeEdges(112)).toEqual({ top: 38, bottom: 178 });
    expect(bladeEdges(1040).top).toBeCloseTo(46, 1);
    expect(bladeEdges(1040).bottom).toBeCloseTo(174, 1);
    const tip = bladeEdges(BLADE_WIDTH);
    expect([tip.top, tip.bottom].map(Math.round)).toEqual([112, 112]);
  });

  it("is higher in warmer weeks and never leaves the blade", () => {
    expect(at(flat(1.2), 10).y).toBeLessThan(at(flat(1), 10).y);
    expect(at(flat(0.8), 10).y).toBeGreaterThan(at(flat(1), 10).y);
    for (const result of [0, 1, 5])
      for (const { x, y } of hardeningLine(flat(result))) {
        const { top, bottom } = bladeEdges(x);
        expect(y).toBeGreaterThanOrEqual(top);
        expect(y).toBeLessThanOrEqual(bottom);
      }
  });

  it("is the mean of three weeks", () => {
    const blade = flat(1);
    blade.weeks.find((item) => item.week === 10)!.result = 1.3;
    const same = at({ ...flat(1.1) }, 10).y;
    for (const week of [9, 10, 11]) expect(at(blade, week).y).toBeCloseTo(same, 0);
    expect(at(blade, 12).y).toBeCloseTo(at(flat(1), 12).y, 5);
  });

  it("ends with the last week that has begun", () => {
    const line = hardeningLine(flat(1, 10));
    expect(line[line.length - 1].x).toBeCloseTo(WEEKS_X + (10 * WEEKS_WIDTH) / 53, 5);
    expect(hardeningLine(flat(1)).at(-1)!.x).toBe(BLADE_WIDTH);
  });

  it("glows in the week of the best battle, inside the blade even at its point", () => {
    const blade = fx.yearBlade(2026);
    expect(bestSpot(blade)!.x).toBeCloseTo(WEEKS_X + (36.5 * WEEKS_WIDTH) / 53, 5);
    const last = fx.yearBlade(2026, 53);
    const spot = bestSpot({
      ...last,
      best: { battleTime: last.weeks.at(-1)!.startsAt, damage: 1 },
    })!;
    const { top, bottom } = bladeEdges(spot.x);
    expect(spot.y).toBeGreaterThan(top);
    expect(spot.y).toBeLessThan(bottom);
    expect(bestSpot({ ...blade, best: null })).toBeNull();
  });
});

it("weighs a battle as the backend does", () => {
  const rust = readFileSync("src-tauri/src/year_blade.rs", "utf8");
  const constant = (name: string) =>
    Number(new RegExp(`const ${name}: \\w+ = ([\\d.]+);`).exec(rust)?.[1]);
  expect(constant("WN8_WEIGHT")).toBe(WN8_WEIGHT);
  expect(constant("DAMAGE_WEIGHT")).toBe(DAMAGE_WEIGHT);
  expect(constant("MIN_TIER_BATTLES")).toBe(MIN_TIER_BATTLES);
});
