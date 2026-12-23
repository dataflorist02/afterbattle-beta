/**
 * The blade of a year (spec 38, stage 7): the engine of the plates with weeks in place of
 * battles, cut to the shape of a blade. Deterministic from the year's weeks; everything here is
 * in the blade's own units (1248 × 220, as on the mockup).
 */
import type { YearBlade } from "../../types";
import { PLATE_WIDTH, hashText } from "./pattern";
import type { PlateBattle } from "./stats";

/** Version of the blade's pattern; the plates of sessions have their own (DAMAST_VERSION). */
export const BLADE_VERSION = "blade-1";
export const BLADE_WIDTH = 1248;
export const BLADE_HEIGHT = 220;
/** The tang ends and the blade begins; the weeks begin a little further. */
export const TANG_WIDTH = 112;
export const WEEKS_X = 118;
export const WEEKS_WIDTH = BLADE_WIDTH - WEEKS_X;
/** The pattern field of the weeks: as wide as a plate, at the scale of its width. */
export const BLADE_FIELD_HEIGHT = (BLADE_HEIGHT * PLATE_WIDTH) / WEEKS_WIDTH;
/** The tier of a year whose tanks have none, as on a plate. */
const DEFAULT_TIER = 8;

/** Every week of the year as a zone of the pattern; one without battles is as usual. */
export function bladePlate(blade: YearBlade): PlateBattle[] {
  const tiers = blade.weeks.flatMap((week) => (week.tier === null ? [] : [week.tier]));
  const tier =
    tiers.length > 0 ? tiers.reduce((sum, value) => sum + value, 0) / tiers.length : DEFAULT_TIER;
  const played = new Map(blade.weeks.map((week) => [week.week, week]));
  return Array.from({ length: blade.yearWeeks }, (_, index) => {
    const week = played.get(index);
    return {
      battleId: `week-${index}`,
      r: week?.result ?? 1,
      damageRatio: week?.damageRatio ?? 1,
      tier: week?.tier ?? tier,
      win: week !== undefined && week.countedBattles > 0 && week.wins * 2 >= week.countedBattles,
      damage: week?.averageDamage ?? null,
      wn8: null,
    };
  });
}

/** Another version, year or week of battles is another picture. */
export const bladeKey = (blade: YearBlade): string =>
  hashText(JSON.stringify([BLADE_VERSION, blade.begunWeeks, bladePlate(blade)]));

type Curve = readonly [
  readonly [number, number],
  readonly [number, number],
  readonly [number, number],
];
/** The back and the edge of the blade, from the tang to the point (quadratic curves). */
const BACK: readonly Curve[] = [
  [
    [112, 38],
    [620, 30],
    [1040, 46],
  ],
  [
    [1040, 46],
    [1160, 52],
    [1248, 112],
  ],
];
const EDGE: readonly Curve[] = [
  [
    [112, 178],
    [620, 184],
    [1040, 174],
  ],
  [
    [1040, 174],
    [1160, 168],
    [1248, 112],
  ],
];

function heightAt(curves: readonly Curve[], x: number): number {
  const [a, b, c] = x <= curves[0][2][0] ? curves[0] : curves[1];
  const along = (t: number, axis: 0 | 1) =>
    (1 - t) ** 2 * a[axis] + 2 * t * (1 - t) * b[axis] + t ** 2 * c[axis];
  // x grows along the curve: halve until the place is known to a small part of a unit.
  let [from, to] = [0, 1];
  for (let step = 0; step < 24; step++) {
    const middle = (from + to) / 2;
    if (along(middle, 0) < x) from = middle;
    else to = middle;
  }
  return along(x <= a[0] ? 0 : x >= c[0] ? 1 : to, 1);
}

/** The top and the bottom of the blade at `x`. */
export const bladeEdges = (x: number) => ({ top: heightAt(BACK, x), bottom: heightAt(EDGE, x) });

/** The outline: the tang, the back to the point and the edge back. */
export function bladePath(
  context: Pick<Path, "beginPath" | "moveTo" | "lineTo" | "quadraticCurveTo" | "closePath">,
) {
  context.beginPath();
  context.moveTo(0, 92);
  context.lineTo(TANG_WIDTH, 88);
  context.lineTo(...BACK[0][0]);
  for (const [, control, end] of BACK) context.quadraticCurveTo(...control, ...end);
  for (const [start, control] of [...EDGE].reverse())
    context.quadraticCurveTo(...control, ...start);
  context.lineTo(TANG_WIDTH, 132);
  context.lineTo(0, 128);
  context.closePath();
}

const weekStep = (blade: YearBlade) => WEEKS_WIDTH / blade.yearWeeks;

/** Where a week begins and how wide it is: the bars under the blade stand under their weeks. */
export const weekPlace = (blade: YearBlade, week: number) => ({
  x: WEEKS_X + week * weekStep(blade),
  width: weekStep(blade),
});

/** The hardened edge: its height as usual, and for a result of 1 more; the least there is. */
const LINE_HEIGHT = 28;
const LINE_PER_RESULT = 95;
const LINE_LEAST = 3;
/** Beyond ±30% the temperature has its full strength (ember.ts). */
const FULL = 0.3;
/** The blade is this high before it narrows to the point; the line narrows with it. */
const FULL_HEIGHT = 128;

/** The line of hardening: the temperature of the weeks, each the mean of three. */
export function hardeningLine(blade: YearBlade): { x: number; y: number }[] {
  if (blade.begunWeeks === 0) return [];
  const results = new Map(blade.weeks.map((week) => [week.week, week.result]));
  const at = (x: number, height: number) => {
    const { top, bottom } = bladeEdges(x);
    return { x, y: bottom - height * Math.min(1, (bottom - top) / FULL_HEIGHT) };
  };
  const heights = Array.from({ length: blade.begunWeeks }, (_, week) => {
    const near = [week - 1, week, week + 1]
      .filter((index) => index >= 0 && index < blade.begunWeeks)
      .map((index) => results.get(index) ?? 1);
    const result = near.reduce((sum, value) => sum + value, 0) / near.length;
    const change = Math.max(-FULL, Math.min(FULL, result - 1));
    return Math.max(LINE_LEAST, LINE_HEIGHT + change * LINE_PER_RESULT);
  });
  const end = weekPlace(blade, blade.begunWeeks).x;
  return [
    at(TANG_WIDTH, heights[0]),
    ...heights.map((height, week) => {
      const { x, width } = weekPlace(blade, week);
      return at(x + width / 2, height);
    }),
    at(Math.min(BLADE_WIDTH, end), heights[heights.length - 1]),
  ];
}

/** The spot's place in the height of the blade (0 is the back). */
const SPOT_DEPTH = 0.25;

/** The one hot spot: the week of the year's best battle. */
export function bestSpot(blade: YearBlade): { x: number; y: number } | null {
  const { best } = blade;
  if (!best) return null;
  const week = blade.weeks.filter((item) => item.startsAt <= best.battleTime).at(-1);
  if (!week) return null;
  const { x: start, width } = weekPlace(blade, week.week);
  const x = start + width / 2;
  const { top, bottom } = bladeEdges(x);
  return { x, y: top + (bottom - top) * SPOT_DEPTH };
}

/** The pattern ends softly within this share of the weeks' width. */
const FADE = 0.03;

/** Raw steel for the weeks to come: the pattern is clear after the `begun` share of its width. */
export function fadeFuture(pixels: Uint8ClampedArray, width: number, begun: number) {
  if (begun >= 1) return;
  for (let x = Math.floor(begun * width); x < width; x++) {
    const alpha = Math.max(0, 1 - (x / width - begun) / FADE);
    for (let at = x * 4 + 3; at < pixels.length; at += width * 4) pixels[at] *= alpha;
  }
}

/** The canvas calls a blade is drawn with. */
export type Path = Pick<
  CanvasRenderingContext2D,
  | "beginPath"
  | "moveTo"
  | "lineTo"
  | "quadraticCurveTo"
  | "closePath"
  | "save"
  | "restore"
  | "clip"
  | "fill"
  | "stroke"
  | "fillRect"
  | "arc"
  | "translate"
  | "scale"
  | "drawImage"
  | "createLinearGradient"
  | "fillStyle"
  | "strokeStyle"
  | "lineWidth"
  | "lineJoin"
  | "globalAlpha"
  | "shadowColor"
  | "shadowBlur"
  | "filter"
>;

/** The app's tokens, read when the blade is drawn. */
export interface BladePalette {
  bg: string;
  steel: string;
  light: string;
  accent: string;
}

/** Draws the blade in its own units; without a `pattern` it is raw steel. */
export function drawBlade(
  context: Path,
  blade: YearBlade,
  pattern: CanvasImageSource | null,
  palette: BladePalette,
) {
  context.save();
  bladePath(context);
  context.clip();
  context.fillStyle = palette.bg;
  context.fillRect(0, 0, BLADE_WIDTH, BLADE_HEIGHT);
  context.globalAlpha = 0.5;
  context.fillStyle = palette.steel;
  context.fillRect(0, 0, BLADE_WIDTH, BLADE_HEIGHT);
  context.globalAlpha = 1;
  if (pattern) {
    context.drawImage(pattern, WEEKS_X, 0, WEEKS_WIDTH, BLADE_HEIGHT);
    // The tang is the same steel, folded over.
    context.save();
    context.translate(2 * WEEKS_X, 0);
    context.scale(-1, 1);
    context.drawImage(pattern, WEEKS_X, 0, WEEKS_WIDTH, BLADE_HEIGHT);
    context.restore();
  }
  // Light from below: the back is in the shade, and so is the tang.
  const shade = context.createLinearGradient(0, 0, 0, BLADE_HEIGHT);
  shade.addColorStop(0, palette.bg);
  shade.addColorStop(0.4, "transparent");
  context.globalAlpha = 0.6;
  context.fillStyle = shade;
  context.fillRect(0, 0, BLADE_WIDTH, BLADE_HEIGHT);
  context.globalAlpha = 0.55;
  context.fillStyle = palette.bg;
  context.fillRect(0, 0, TANG_WIDTH, BLADE_HEIGHT);
  const line = hardeningLine(blade);
  if (pattern && line.length > 0) {
    const along = () => {
      context.beginPath();
      line.forEach(({ x, y }, index) =>
        index === 0 ? context.moveTo(x, y) : context.lineTo(x, y),
      );
    };
    along();
    context.lineTo(line[line.length - 1].x, BLADE_HEIGHT);
    context.lineTo(line[0].x, BLADE_HEIGHT);
    context.closePath();
    context.globalAlpha = 0.72;
    context.fillStyle = palette.light;
    context.filter = "blur(3px)";
    context.fill();
    context.filter = "none";
    along();
    context.globalAlpha = 0.9;
    context.strokeStyle = palette.light;
    context.lineWidth = 1.5;
    context.lineJoin = "round";
    context.stroke();
  }
  // The ridge.
  context.beginPath();
  context.moveTo(TANG_WIDTH, 100);
  context.quadraticCurveTo(640, 94, 1120, 108);
  context.globalAlpha = 0.45;
  context.strokeStyle = palette.bg;
  context.lineWidth = 2;
  context.stroke();
  context.restore();
  const spot = pattern && bestSpot(blade);
  if (spot) {
    context.save();
    context.shadowColor = palette.accent;
    context.shadowBlur = 48;
    context.fillStyle = palette.accent;
    context.beginPath();
    context.arc(spot.x, spot.y, 7, 0, Math.PI * 2);
    // Twice: the glow of one is faint on bright steel.
    context.fill();
    context.fill();
    context.restore();
  }
}
