/**
 * The blade's pattern, drawn once by the worker with the window in front (never while the game
 * is) and kept in memory for the screen and the saved picture of the same year.
 */
import type { YearBlade } from "../../types";
import {
  BLADE_FIELD_HEIGHT,
  BLADE_HEIGHT,
  WEEKS_WIDTH,
  bladeKey,
  bladePlate,
  fadeFuture,
  type BladePalette,
} from "./blade";
import { renderStill } from "./engine";
import { inFront } from "./front";

/** Pixels per unit: sharp on a 2× screen and on the saved picture. */
export const BLADE_SCALE = 2;
/** The years seen last; each is a few megabytes. */
const KEPT = 2;

const pictures = new Map<string, Promise<HTMLCanvasElement>>();

async function draw(blade: YearBlade): Promise<HTMLCanvasElement> {
  const [width, height] = [WEEKS_WIDTH * BLADE_SCALE, BLADE_HEIGHT * BLADE_SCALE];
  await inFront();
  const { pixels } = await renderStill(
    bladePlate(blade),
    width,
    height,
    "pixels",
    1,
    BLADE_FIELD_HEIGHT,
  );
  if (!pixels) throw new Error("blade: the pattern was not drawn");
  fadeFuture(pixels, width, blade.begunWeeks / blade.yearWeeks);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("blade: no 2d context");
  const image = context.createImageData(width, height);
  image.data.set(pixels);
  context.putImageData(image, 0, 0);
  return canvas;
}

export function bladePicture(blade: YearBlade): Promise<HTMLCanvasElement> {
  const key = bladeKey(blade);
  const known = pictures.get(key);
  if (known) return known;
  const picture = draw(blade);
  pictures.set(key, picture);
  picture.catch(() => pictures.delete(key));
  for (const old of [...pictures.keys()].slice(0, -KEPT)) pictures.delete(old);
  return picture;
}

export function bladePalette(): BladePalette {
  const style = getComputedStyle(document.documentElement);
  const token = (name: string) => style.getPropertyValue(name).trim();
  return {
    bg: token("--bg"),
    steel: token("--temp-steel-low"),
    light: token("--text"),
    accent: token("--accent"),
  };
}
