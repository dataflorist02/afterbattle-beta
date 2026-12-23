import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { moe, moeBattles } from "../test/fixtures";
import { plain } from "../test/text";
import {
  MARK_CHANGE_BATTLES,
  MARK_THRESHOLDS,
  formatMark,
  markMissing,
  markPlot,
  signedPoints,
} from "./moe";

const tank = (name: string) => moe().tanks.find((item) => item.tankName === name)!;

describe("the numbers of a mark", () => {
  it("is a whole percent, and never a mark that is not there yet while it counts", () => {
    expect(formatMark(79)).toBe("79%");
    expect(formatMark(100)).toBe("100%");
    expect(formatMark(0)).toBe("0%");
    // Between two values of a counting number.
    expect(formatMark(84.98)).toBe("84%");
  });

  it("has a sign and a unit on whole points, a real minus, and … for none", () => {
    const told = (value: number | null, language: "pl" | "en" = "pl") =>
      plain(signedPoints(value, language));
    expect(told(2)).toBe("+2 pkt");
    expect(told(-1)).toBe("−1 pkt");
    expect(told(0)).toBe("0 pkt");
    expect(told(null)).toBe("…");
    expect(told(1, "en")).toBe("+1 pt");
    expect(told(-1, "en")).toBe("−1 pt");
    expect(told(2, "en")).toBe("+2 pts");
    expect(told(0, "en")).toBe("0 pts");
  });

  it("tells the whole points to the next mark, and none when there is nothing to go", () => {
    expect(markMissing(tank("Alpha"))).toBe(6);
    expect(markMissing(tank("Charlie"))).toBe(1);
    expect(markMissing(tank("Echo"))).toBe(24);
    expect(markMissing(tank("Delta"))).toBeNull();
    // Two marks at 80% need 95%, not 85%.
    expect(markMissing({ marks: 2, percent: 80 })).toBe(15);
    // At the threshold or over it without its mark.
    expect(markMissing({ marks: 1, percent: 85 })).toBeNull();
    expect(markMissing({ marks: 1, percent: 86 })).toBeNull();
  });

  it("has the constants of the backend", () => {
    const rust = readFileSync("src-tauri/src/moe.rs", "utf8");
    expect(rust).toContain(
      `THRESHOLDS: [f64; 3] = [${MARK_THRESHOLDS.map((value) => value.toFixed(1)).join(", ")}]`,
    );
    expect(rust).toContain(`CHANGE_BATTLES: usize = ${MARK_CHANGE_BATTLES};`);
  });
});

describe("the chart of a mark", () => {
  it("shows the marks above the lowest percent, the next one brighter", () => {
    const plot = markPlot(moeBattles(), tank("Alpha"));
    expect(plot.lines.map((line) => [line.percent, line.next])).toEqual([
      [65, false],
      [85, true],
      [95, false],
    ]);
    // 65 is above 58: the scale starts lower.
    const low = markPlot(moeBattles(60, 58), tank("Bravo"));
    expect(low.lines.map((line) => line.percent)).toEqual([65, 85, 95]);
    expect(low.points.every((point) => point.y >= 0 && point.y <= 1)).toBe(true);
    const high = markPlot(moeBattles(5, 100), tank("Delta"));
    expect(high.lines.map((line) => line.percent)).toEqual([65, 85, 95]);
    expect(Math.max(...high.points.map((point) => point.y))).toBeLessThanOrEqual(1);
  });

  it("goes from the left to now, a short history not across the whole width", () => {
    const { points } = markPlot(moeBattles(), tank("Alpha"));
    expect(points).toHaveLength(60);
    expect(points[0].x).toBe(0);
    expect(points[59].x).toBeCloseTo(0.715, 2);
    expect(points[59].y).toBeGreaterThan(points[0].y);
    const few = markPlot(moeBattles(5), tank("Alpha")).points;
    expect(few[4].x).toBeCloseTo((0.715 * 4) / 30, 2);
    expect(markPlot(moeBattles(1), tank("Alpha")).points[0].x).toBe(0);
  });

  it("draws the way to the next mark: the more battles, the longer", () => {
    const way = (battlesToNext: number | null) =>
      markPlot(moeBattles(), { ...tank("Alpha"), battlesToNext }).target!;
    const [near, far] = [way(5), way(40)];
    expect(near.x - 0.715).toBeGreaterThan(0.13);
    expect(far.x).toBeGreaterThan(near.x);
    expect(way(200).x).toBeLessThanOrEqual(0.9);
    expect(way(null).x).toBe(far.x);
    expect(far.y).toBe(markPlot(moeBattles(), tank("Alpha")).lines[1].y);
    expect(markPlot(moeBattles(), tank("Echo")).target).toBeNull();
    expect(markPlot(moeBattles(5, 96), tank("Delta")).target).toBeNull();
  });
});
