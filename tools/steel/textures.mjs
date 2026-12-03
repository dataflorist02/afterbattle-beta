/**
 * The session card's seven pictures of steel (spec 36 B8), drawn by this code only: a plate of
 * brushed steel with a horizontal grain; heat that runs along the grain from the right end;
 * frost as a fine matte grain that spreads from the right. No photograph, no game art.
 *
 * Deterministic: every random number comes from an integer hash of the pixel and SEED, and the
 * arithmetic uses only + − × ÷ and sqrt, which give the same bits on every machine. The same
 * code always draws the same pixels; `src/assets/steel/steel.test.ts` checks the files against it.
 */
import { deflateSync, inflateSync } from "node:zlib";

export const SEED = 0x36b8;
export const WIDTH = 960;
export const HEIGHT = 256;
/** Hot to cold, the order of `STEEL_STATES` in src/lib/ember.ts. */
export const STATES = ["glowing", "hot", "warm", "clean", "cool", "frosted", "frozen"];
/** The card's text stays inside this part of its width (base.css `.steel-card`). */
export const TEXT_ZONE = 0.62;

/** How far from the right end the heat reaches, and how hot its end is (0–1 on the ramp). */
export const HEAT = {
  warm: { reach: 0.2, peak: 0.34 },
  hot: { reach: 0.4, peak: 0.7 },
  glowing: { reach: 0.55, peak: 1 },
};
/** Where the frost starts (part of the width) and how much of the right end it covers. */
export const FROST = {
  cool: { start: 0.72, cover: 0.42 },
  frosted: { start: 0.5, cover: 0.66 },
  frozen: { start: 0.26, cover: 0.9 },
};

/** A number in [0, 1) from two integers and a salt (an integer hash, the same everywhere). */
function hash(x, y, salt) {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul(salt, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const clamp01 = (value) => (value < 0 ? 0 : value > 1 ? 1 : value);
const smooth = (t) => t * t * (3 - 2 * t);
const mix = (a, b, t) => a + (b - a) * t;

/** Smooth noise in [0, 1) along one line: knots `cell` apart, eased between them. */
function noise1(position, cell, line, salt) {
  const at = position / cell;
  const knot = Math.floor(at);
  return mix(hash(knot, line, salt), hash(knot + 1, line, salt), smooth(at - knot));
}

/** Smooth noise in [0, 1) on the plane. */
function noise2(x, y, cell, salt) {
  const ax = x / cell;
  const ay = y / cell;
  const ix = Math.floor(ax);
  const iy = Math.floor(ay);
  const tx = smooth(ax - ix);
  const ty = smooth(ay - iy);
  return mix(
    mix(hash(ix, iy, salt), hash(ix + 1, iy, salt), tx),
    mix(hash(ix, iy + 1, salt), hash(ix + 1, iy + 1, salt), tx),
    ty,
  );
}

/** The brushed plate: one pixel's colour before heat or frost. */
function steel(x, y) {
  const down = y / (HEIGHT - 1);
  // Navy steel, a little lighter at the top.
  let r = mix(27, 18, down);
  let g = mix(34, 24, down);
  let b = mix(48, 36, down);
  // The grain: every row has its own tone, long strokes along it and a fine tooth.
  const row = noise1(y, 3, 0, SEED + 1) * 0.6 + hash(0, y, SEED + 2) * 0.4;
  const stroke = noise1(x, 46 + hash(1, y, SEED + 3) * 90, y, SEED + 4);
  // The tooth is two pixels long: it follows the grain, and the picture stays small.
  const tooth = hash(x >> 1, y, SEED + 5);
  const light = (row - 0.5) * 11 + (stroke - 0.5) * 9 + (tooth - 0.5) * 2;
  r += light;
  g += light * 1.04;
  b += light * 1.12;
  return [r, g, b];
}

/** The colours of heated steel, from the plate's own colour to yellow. */
const HEAT_RAMP = [
  [0.16, [58, 15, 12]],
  [0.34, [126, 27, 11]],
  [0.56, [206, 68, 12]],
  [0.78, [244, 126, 22]],
  [1, [255, 208, 98]],
];

function heated(base, heat) {
  if (heat <= 0) return base;
  let from = [0, base];
  for (const stop of HEAT_RAMP) {
    if (heat <= stop[0]) {
      const t = (heat - from[0]) / (stop[0] - from[0]);
      return [0, 1, 2].map((channel) => mix(from[1][channel], stop[1][channel], t));
    }
    from = stop;
  }
  return HEAT_RAMP[HEAT_RAMP.length - 1][1];
}

/** How hot the pixel is: the heat comes from the right end and runs along the grain. */
function heatAt(x, y, { reach, peak }, state) {
  const across = x / (WIDTH - 1);
  // The front is ragged along the rows, as heat follows the strokes of the grain.
  const ragged = noise1(y, 5, 1, SEED + 6) * 0.6 + hash(2, y, SEED + 7) * 0.4;
  // The first tenth of the way is too faint to see, so the front starts a little further left
  // than the heat is seen to reach.
  const front = 1 - reach * 1.16 + (ragged - 0.5) * 0.07;
  const along = clamp01((across - front) / (1 - front));
  let heat = peak * along * Math.sqrt(along);
  // Strokes of the grain glow a little unevenly.
  const stroke = noise1(x, 70, y, SEED + 8);
  heat *= 0.88 + 0.12 * ragged + (stroke - 0.5) * 0.1;
  if (state === "glowing") {
    // A bright middle: the plate is hottest half-way up its right end.
    const off = (y / (HEIGHT - 1) - 0.5) / 0.36;
    heat *= 0.8 + 0.26 / (1 + off * off * off * off);
  }
  return clamp01(heat);
}

const FROST_COLOUR = [178, 198, 222];

/**
 * Frost on the pixel: `grain` is how much of a single grain lies on it (0–1; grains are single
 * pixels, without a direction: never needles or facets), `haze` the matte bloom between
 * the grains where they lie close. Both grow to the right.
 */
function frostAt(x, y, { start, cover }) {
  const across = x / (WIDTH - 1);
  // The edge of the frost wanders a little, without a direction.
  const edge = start + (noise2(x, y, 34, SEED + 9) - 0.5) * 0.1;
  const along = clamp01((across - edge) / (1 - edge));
  let density = cover * smooth(along) * Math.sqrt(smooth(along));
  // Matte patches: thinner and thicker places, about 20 px across.
  density *= 0.7 + 0.6 * noise2(x, y, 19, SEED + 10);
  // Under the card's text the frost stays thin (spec 36 B8: the left side stays dark).
  if (across < TEXT_ZONE) density = Math.min(density, 0.24);
  const haze = density * density * 0.3;
  if (hash(x, y, SEED + 11) >= density) return { grain: 0, haze };
  // Four strengths of a grain: enough for a matte look, and the picture stays small.
  return { grain: 0.2 + 0.15 * Math.floor(hash(x, y, SEED + 12) * 4), haze };
}

/** One state's picture: RGB bytes, row by row. */
export function renderState(state) {
  if (!STATES.includes(state)) throw new Error(`steel: unknown state ${state}`);
  const pixels = new Uint8Array(WIDTH * HEIGHT * 3);
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      let colour = steel(x, y);
      if (state in HEAT) colour = heated(colour, heatAt(x, y, HEAT[state], state));
      if (state in FROST) {
        const frost = frostAt(x, y, FROST[state]);
        // Cold steel is a little bluer and darker under the frost.
        colour = [colour[0] * 0.92, colour[1] * 0.97, colour[2] * 1.04];
        const lies = frost.haze + (1 - frost.haze) * frost.grain;
        if (lies > 0)
          colour = [0, 1, 2].map((channel) => mix(colour[channel], FROST_COLOUR[channel], lies));
      }
      const at = (y * WIDTH + x) * 3;
      for (let channel = 0; channel < 3; channel++) {
        const value = Math.round(colour[channel]);
        pixels[at + channel] = value < 0 ? 0 : value > 255 ? 255 : value;
      }
    }
  }
  return pixels;
}

// PNG, 8-bit RGB, written and read here so that no library and no other program is needed.

const CRC = new Uint32Array(256).map((_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value >>> 0;
});

function crc32(bytes) {
  let value = 0xffffffff;
  for (const byte of bytes) value = CRC[(value ^ byte) & 0xff] ^ (value >>> 8);
  return (value ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "latin1");
  Buffer.from(data).copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** RGB bytes as a PNG file (filter "Sub" on every row: neighbours along the grain are close). */
export function encodePng(pixels, width = WIDTH, height = HEIGHT) {
  const stride = width * 3;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const row = y * (stride + 1);
    raw[row] = 1;
    for (let index = 0; index < stride; index++) {
      const left = index >= 3 ? pixels[y * stride + index - 3] : 0;
      raw[row + 1 + index] = (pixels[y * stride + index] - left) & 0xff;
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 2;
  return Buffer.concat([
    SIGNATURE,
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/** The RGB bytes of a PNG written by `encodePng` (8-bit RGB, filters None and Sub). */
export function decodePng(file) {
  const bytes = Buffer.from(file);
  if (!bytes.subarray(0, 8).equals(SIGNATURE)) throw new Error("steel: not a PNG");
  let width = 0;
  let height = 0;
  const data = [];
  for (let at = 8; at < bytes.length; ) {
    const length = bytes.readUInt32BE(at);
    const type = bytes.toString("latin1", at + 4, at + 8);
    const body = bytes.subarray(at + 8, at + 8 + length);
    if (type === "IHDR") {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      if (body[8] !== 8 || body[9] !== 2 || body[12] !== 0)
        throw new Error("steel: only 8-bit RGB without interlace");
    } else if (type === "IDAT") data.push(body);
    at += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(data));
  const stride = width * 3;
  const pixels = new Uint8Array(stride * height);
  for (let y = 0; y < height; y++) {
    const row = y * (stride + 1);
    const filter = raw[row];
    if (filter > 1) throw new Error(`steel: filter ${filter} is not written by encodePng`);
    for (let index = 0; index < stride; index++) {
      const left = filter === 1 && index >= 3 ? pixels[y * stride + index - 3] : 0;
      pixels[y * stride + index] = (raw[row + 1 + index] + left) & 0xff;
    }
  }
  return { width, height, pixels };
}

/** Relative luminance (WCAG) of an sRGB colour given in bytes. */
export function luminance(r, g, b) {
  const linear = (byte) => {
    const value = byte / 255;
    return value <= 0.04045 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

export const fileName = (state) => `steel-${state}.png`;
