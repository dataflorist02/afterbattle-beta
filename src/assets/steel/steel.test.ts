/**
 * The session card's seven pictures of steel (spec 36 B8): the files in the repository are
 * exactly what tools/steel/textures.mjs draws, the heat and the frost reach as far as the spec
 * says, and the card's text keeps its contrast on every one of them.
 */
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { STEEL_STATES, type SteelState } from "../../lib/ember";
import {
  HEIGHT,
  STATES,
  TEXT_ZONE,
  WIDTH,
  decodePng,
  fileName,
  luminance,
  renderState,
} from "../../../tools/steel/textures.mjs";

const FOLDER = "src/assets/steel";
const pictures = new Map<string, Uint8Array>();
function picture(state: string): Uint8Array {
  let pixels = pictures.get(state);
  if (!pixels) {
    const decoded = decodePng(readFileSync(`${FOLDER}/${fileName(state)}`));
    expect([decoded.width, decoded.height]).toEqual([WIDTH, HEIGHT]);
    pixels = decoded.pixels;
    pictures.set(state, pixels);
  }
  return pixels;
}
const rgb = (pixels: Uint8Array, x: number, y: number) => {
  const at = (y * WIDTH + x) * 3;
  return [pixels[at], pixels[at + 1], pixels[at + 2]] as const;
};
const light = (pixels: Uint8Array, x: number, y: number) => luminance(...rgb(pixels, x, y));

/** A text colour of tokens.css as its luminance. */
function tokenLuminance(name: string): number {
  const tokens = readFileSync("src/styles/tokens.css", "utf8");
  const hex = new RegExp(`--${name}:\\s*#([0-9a-f]{6});`, "i").exec(tokens)?.[1];
  if (!hex) throw new Error(`no hex token --${name}`);
  const byte = (at: number) => parseInt(hex.slice(at, at + 2), 16);
  return luminance(byte(0), byte(2), byte(4));
}
const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/** The part of the width, counted from the right end, where most of a column is `marked`. */
function reach(marked: (x: number, y: number) => boolean, share: number): number {
  for (let x = 0; x < WIDTH; x++) {
    let count = 0;
    for (let y = 0; y < HEIGHT; y++) if (marked(x, y)) count++;
    if (count / HEIGHT >= share) return 1 - x / WIDTH;
  }
  return 0;
}

describe("pictures of steel for the session card (spec 36 B8)", () => {
  it("are the seven states of ember.ts, each one file, and nothing else", () => {
    expect([...STATES]).toEqual([...STEEL_STATES]);
    expect(
      readdirSync(FOLDER)
        .filter((name) => name.endsWith(".png"))
        .sort(),
    ).toEqual(STEEL_STATES.map(fileName).sort());
  });

  it.each(STEEL_STATES)("%s is exactly what the script draws", (state) => {
    const drawn = renderState(state);
    const kept = picture(state);
    expect(kept.length).toBe(drawn.length);
    let different = 0;
    for (let index = 0; index < drawn.length; index++)
      if (drawn[index] !== kept[index]) different++;
    expect(different).toBe(0);
  });

  it("draws the same pixels every time (seeded, no clock, no Math.random)", () => {
    const [first, second] = [renderState("frozen"), renderState("frozen")];
    expect(first.every((value, index) => value === second[index])).toBe(true);
  });

  it("clean steel is a dark plate with a horizontal grain, without heat or frost", () => {
    const clean = picture("clean");
    let along = 0;
    let across = 0;
    let brightest = 0;
    for (let y = 0; y < HEIGHT - 1; y++)
      for (let x = 0; x < WIDTH - 1; x++) {
        const here = light(clean, x, y);
        along += Math.abs(here - light(clean, x + 1, y));
        across += Math.abs(here - light(clean, x, y + 1));
        brightest = Math.max(brightest, here);
        const [r, , b] = rgb(clean, x, y);
        // Navy steel: never warmer than it is blue.
        expect(r).toBeLessThan(b);
      }
    // Neighbours along a row are far closer than neighbours across the rows: brushed.
    expect(along / across).toBeLessThan(0.4);
    expect(brightest).toBeLessThan(0.04);
  });

  it.each([
    ["warm", 0.2],
    ["hot", 0.4],
    ["glowing", 0.55],
  ] as const)("%s: the heat reaches about %s of the width from the right end", (state, wide) => {
    const hot = picture(state);
    // Heated: clearly more red than blue (the plate itself is bluer than it is red).
    const heated = (x: number, y: number) => {
      const [r, , b] = rgb(hot, x, y);
      return r > b + 4;
    };
    const measured = reach(heated, 0.5);
    expect(measured).toBeGreaterThan(wide - 0.06);
    expect(measured).toBeLessThan(wide + 0.06);
    // Along the grain from the right, not a band from the bottom: the top and the bottom rows
    // of the right end are as hot as each other, and the left end is cold on every row.
    for (const y of [2, HEIGHT - 3]) {
      expect(heated(WIDTH - 2, y)).toBe(true);
      expect(heated(4, y)).toBe(false);
    }
  });

  it("goes from steel through dark red and orange to yellow, one step further per state", () => {
    const hottest = (state: SteelState) => {
      const pixels = picture(state);
      let best = [0, 0, 0] as readonly [number, number, number];
      for (let y = 0; y < HEIGHT; y++) {
        const colour = rgb(pixels, WIDTH - 1, y);
        if (colour[0] + colour[1] > best[0] + best[1]) best = colour;
      }
      return best;
    };
    const [warm, hot, glowing] = (["warm", "hot", "glowing"] as const).map(hottest);
    // Warm: dark red only.
    expect(warm[0]).toBeGreaterThan(90);
    expect(warm[0]).toBeLessThan(170);
    expect(warm[1]).toBeLessThan(50);
    // Hot: orange, not yet yellow.
    expect(hot[0]).toBeGreaterThan(200);
    expect(hot[1]).toBeGreaterThan(60);
    expect(hot[1]).toBeLessThan(150);
    // Glowing: a bright, yellow middle of the right end, brighter than its corners.
    expect(glowing[0]).toBeGreaterThan(245);
    expect(glowing[1]).toBeGreaterThan(180);
    const end = picture("glowing");
    expect(light(end, WIDTH - 1, HEIGHT / 2)).toBeGreaterThan(light(end, WIDTH - 1, 3) * 1.15);
  });

  describe("frost", () => {
    const clean = () => picture("clean");
    /** A pixel with frost on it: clearly lighter than the bare plate. */
    const frosty = (pixels: Uint8Array) => (x: number, y: number) =>
      light(pixels, x, y) > light(clean(), x, y) + 0.03;
    const cover = (state: SteelState, from: number, to: number) => {
      const marked = frosty(picture(state));
      let count = 0;
      const first = Math.floor(from * WIDTH);
      const last = Math.floor(to * WIDTH);
      for (let y = 0; y < HEIGHT; y++) for (let x = first; x < last; x++) if (marked(x, y)) count++;
      return count / ((last - first) * HEIGHT);
    };

    it("covers more of the plate, and from further left, with every colder state", () => {
      const states = ["cool", "frosted", "frozen"] as const;
      const whole = states.map((state) => cover(state, 0, 1));
      expect(whole[0]).toBeGreaterThan(0.02);
      expect(whole[1]).toBeGreaterThan(whole[0] * 1.5);
      expect(whole[2]).toBeGreaterThan(whole[1] * 1.3);
      const from = states.map((state) => reach(frosty(picture(state)), 0.1));
      expect(from[0]).toBeLessThan(from[1]);
      expect(from[1]).toBeLessThan(from[2]);
      // The right end of the coldest plate is mostly frost.
      expect(cover("frozen", 0.9, 1)).toBeGreaterThan(0.6);
    });

    it("leaves the left half dark: at most about a quarter of it under frost", () => {
      for (const state of ["cool", "frosted", "frozen"] as const)
        expect(cover(state, 0, 0.5), state).toBeLessThan(0.25);
      expect(cover("cool", 0, 0.5)).toBe(0);
    });

    it("is a fine grain without a direction: no needles, no facets", () => {
      const marked = frosty(picture("frozen"));
      const from = Math.floor(0.7 * WIDTH);
      const runs = (alongRows: boolean) => {
        let total = 0;
        let count = 0;
        const outer = alongRows ? HEIGHT : WIDTH - from;
        const inner = alongRows ? WIDTH - from : HEIGHT;
        for (let a = 0; a < outer; a++) {
          let run = 0;
          for (let b = 0; b <= inner; b++) {
            const on = b < inner && (alongRows ? marked(from + b, a) : marked(from + a, b));
            if (on) run++;
            else if (run > 0) {
              total += run;
              count++;
              run = 0;
            }
          }
        }
        return total / count;
      };
      const [horizontal, vertical] = [runs(true), runs(false)];
      // Grains, not lines: runs of frost are short and as long one way as the other.
      expect(horizontal / vertical).toBeGreaterThan(0.8);
      expect(horizontal / vertical).toBeLessThan(1.25);
      expect(Math.max(horizontal, vertical)).toBeLessThan(6);
    });
  });

  it.each(STEEL_STATES)("%s: the card's text keeps a contrast of 4.5:1 or more", (state) => {
    const pixels = picture(state);
    const zone = Math.floor(TEXT_ZONE * WIDTH);
    const BLOCK = 6;
    // The lightest place a letter can stand on: the mean of a 6 × 6 px block.
    let lightest = 0;
    for (let top = 0; top + BLOCK <= HEIGHT; top += BLOCK)
      for (let left = 0; left + BLOCK <= zone; left += BLOCK) {
        let sum = 0;
        for (let y = top; y < top + BLOCK; y++)
          for (let x = left; x < left + BLOCK; x++) sum += light(pixels, x, y);
        lightest = Math.max(lightest, sum / (BLOCK * BLOCK));
      }
    for (const token of ["text", "text-soft"])
      expect(contrast(tokenLuminance(token), lightest), `--${token}`).toBeGreaterThanOrEqual(4.5);
  });
});
