/**
 * Colors of the style sheets for tests (spec 35 D11, P15): six-digit hex, rgb or rgb with alpha,
 * and OKLCH (with or without alpha) read into sRGB channels 0–255 and an alpha 0–1, so a token
 * written in OKLCH can be compared with its former hex value and measured for contrast.
 */
export type Rgba = { r: number; g: number; b: number; a: number };

function fromLinear(channel: number): number {
  const clamped = Math.min(1, Math.max(0, channel));
  const encoded = clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * clamped ** (1 / 2.4) - 0.055;
  return encoded * 255;
}

function oklchToRgb(lightness: number, chroma: number, hue: number): [number, number, number] {
  const a = chroma * Math.cos((hue * Math.PI) / 180);
  const b = chroma * Math.sin((hue * Math.PI) / 180);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    fromLinear(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    fromLinear(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    fromLinear(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

export function parseColor(value: string): Rgba {
  const text = value.trim().toLowerCase();
  const hex = /^#([0-9a-f]{6})$/.exec(text);
  if (hex) {
    const digits = hex[1];
    return {
      r: parseInt(digits.slice(0, 2), 16),
      g: parseInt(digits.slice(2, 4), 16),
      b: parseInt(digits.slice(4, 6), 16),
      a: 1,
    };
  }
  const rgba = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(
    text,
  );
  if (rgba)
    return {
      r: Number(rgba[1]),
      g: Number(rgba[2]),
      b: Number(rgba[3]),
      a: rgba[4] === undefined ? 1 : Number(rgba[4]),
    };
  const oklch = /^oklch\(\s*([\d.]+)%\s+([\d.]+)\s+([\d.]+)\s*(?:\/\s*([\d.]+)\s*)?\)$/.exec(text);
  if (oklch) {
    const [r, g, b] = oklchToRgb(Number(oklch[1]) / 100, Number(oklch[2]), Number(oklch[3]));
    return { r, g, b, a: oklch[4] === undefined ? 1 : Number(oklch[4]) };
  }
  throw new Error(`not a color: ${value}`);
}

function toOklab({ r, g, b }: Rgba): [number, number, number] {
  const [lr, lg, lb] = [r, g, b].map((channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** Lightness, chroma and hue (0–360°) of a color in OKLCH. */
export function oklchOf(color: Rgba): { l: number; c: number; h: number } {
  const [l, a, b] = toOklab(color);
  return { l, c: Math.hypot(a, b), h: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360 };
}

/**
 * `color-mix(in oklab | oklch, first share, second)` of two opaque colors, `share` 0–1. In OKLCH
 * the hue takes the shorter way round, as browsers do (spec 37 point 10: that way led from ember
 * to steel through pink).
 */
export function mix(first: Rgba, second: Rgba, share: number, space: "oklab" | "oklch"): Rgba {
  const of = (x: number, y: number) => x * share + y * (1 - share);
  if (space === "oklab") {
    const [p, q] = [toOklab(first), toOklab(second)];
    const [l, a, b] = [of(p[0], q[0]), of(p[1], q[1]), of(p[2], q[2])];
    const [r, g, blue] = oklchToRgb(l, Math.hypot(a, b), (Math.atan2(b, a) * 180) / Math.PI);
    return { r, g, b: blue, a: 1 };
  }
  const [p, q] = [oklchOf(first), oklchOf(second)];
  const turn = ((q.h - p.h + 540) % 360) - 180;
  const [r, g, b] = oklchToRgb(of(p.l, q.l), of(p.c, q.c), p.h + turn * (1 - share));
  return { r, g, b, a: 1 };
}

/** The color laid over an opaque background (alpha blending in sRGB, as browsers paint). */
export function over(top: Rgba, bottom: Rgba): Rgba {
  const mix = (front: number, back: number) => front * top.a + back * (1 - top.a);
  return { r: mix(top.r, bottom.r), g: mix(top.g, bottom.g), b: mix(top.b, bottom.b), a: 1 };
}

function luminance({ r, g, b }: Rgba): number {
  const [lr, lg, lb] = [r, g, b].map((channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
}

/** WCAG 2 contrast ratio of two opaque colors. */
export function contrastRatio(first: Rgba, second: Rgba): number {
  const [light, dark] = [luminance(first), luminance(second)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/** The largest difference of one sRGB channel (0–255) between two colors. */
export function channelDistance(first: Rgba, second: Rgba): number {
  return Math.max(
    Math.abs(first.r - second.r),
    Math.abs(first.g - second.g),
    Math.abs(first.b - second.b),
    Math.abs(first.a - second.a) * 255,
  );
}
