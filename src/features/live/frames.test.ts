/**
 * The still pictures instead of the shader (spec 38, 2B): they are the author's frames, and the
 * text over them keeps 4.5:1 on the brightest pixel under it, wherever the text ends.
 */
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { STEEL_STATES } from "../../lib/ember";
import { contrastRatio, parseColor } from "../../test/color";
import { decodeJpeg } from "../../test/jpeg";
import { LIVE_HEIGHT } from "./engine";

const tokens = readFileSync("src/styles/tokens.css", "utf8");
const token = (name: string) => new RegExp(`--${name}:\\s*([^;]+);`).exec(tokens)![1];
const layout = readFileSync("src/styles/layout.css", "utf8");
/** The scrim over the text's part of a picture: `rgba(…, alpha)` of the page's ground. */
const scrim = parseColor(token("live-scrim"));
const pictures = STEEL_STATES.map((state) => ({
  state,
  ...decodeJpeg(readFileSync(`src/assets/live/${state}.jpg`)),
}));

/** The lowest contrast of `color` over the pixels chosen, with or without the scrim. */
function lowest(
  picture: (typeof pictures)[number],
  color: string,
  under: (x: number, y: number) => boolean,
  covered: boolean,
): number {
  const { width, height, rgb } = picture;
  const text = parseColor(color);
  let least = Infinity;
  const over = (channel: number, ground: number) =>
    covered ? channel * (1 - scrim.a) + ground * scrim.a : channel;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      if (!under(x / width, (y / height) * LIVE_HEIGHT)) continue;
      const at = (y * width + x) * 3;
      const ground = {
        r: over(rgb[at], scrim.r),
        g: over(rgb[at + 1], scrim.g),
        b: over(rgb[at + 2], scrim.b),
        a: 1,
      };
      least = Math.min(least, contrastRatio(text, ground));
    }
  return least;
}

describe("the still pictures of the live background", () => {
  it("are the seven frames of the mockup, unchanged", () => {
    expect(readdirSync("src/assets/live").sort()).toEqual(
      STEEL_STATES.map((state) => `${state}.jpg`).sort(),
    );
    for (const state of STEEL_STATES)
      expect(readFileSync(`src/assets/live/${state}.jpg`), state).toEqual(
        readFileSync(`docs/mockups/1-1/tlo-klatki/${state}.jpg`),
      );
  });

  it("cover the text's part with a scrim of the page's ground", () => {
    expect([scrim.r, scrim.g, scrim.b]).toEqual(
      (({ r, g, b }) => [r, g, b])(parseColor(token("bg"))),
    );
    expect(layout).toMatch(/\.live-scrim\s*\{[^}]*background:[^;]*var\(--live-scrim\)/);
  });

  it.each(pictures.map((picture) => [picture.state, picture] as const))(
    "%s: text keeps 4.5:1 on the brightest pixel under it",
    (_state, picture) => {
      // Beside the hero the text ends at 0.8 of the width at most (`textEdge`), on the scrim.
      const head = (x: number, y: number) => x < 0.8 && y < 460;
      for (const name of ["text", "text-soft"])
        expect(lowest(picture, token(name), head, true), name).toBeGreaterThanOrEqual(4.5);
      // The window's title and the rows below reach over the whole width, without the scrim.
      const below = (_x: number, y: number) => y >= 460;
      for (const name of ["text", "text-soft", "text-2"])
        expect(lowest(picture, token(name), below, false), name).toBeGreaterThanOrEqual(4.5);
      const title = (x: number, y: number) => x < 0.3 && y < 36;
      expect(lowest(picture, token("text-2"), title, true)).toBeGreaterThanOrEqual(4.5);
    },
  );
});
