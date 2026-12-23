/**
 * "Zapisz klingę" (spec 38, stage 7): the year as a 1600 × 900 PNG, saved by the player through
 * the save dialog. As the card of a session it holds labels and numbers only: no nickname, no
 * account id, no names of tanks (the backend also strips any text chunk from the PNG).
 */
import { api } from "../../api";
import { tempColor, type Heat } from "../../lib/ember";
import type { YearBlade } from "../../types";
import { BLADE_WIDTH, bladePath, drawBlade, weekPlace } from "./blade";
import { bladePalette, bladePicture } from "./bladePicture";
import { CARD_LOGO_SIZE, NUMBER_FONT, TEXT_FONT, cardPalette, drawBrand, fontsReady } from "./card";
import { loadBrandLogo } from "./logo";

export const YEAR_WIDTH = 1600;
export const YEAR_HEIGHT = 900;
const MARGIN = 72;
const INNER = YEAR_WIDTH - 2 * MARGIN;
const SCALE = INNER / BLADE_WIDTH;
const BLADE_Y = 380;
const BARS_Y = 644;
const BARS_HEIGHT = 92;

export interface YearNumber {
  value: string;
  label: string;
}

/** Everything written on the picture. */
export interface YearText {
  title: string;
  hero: YearNumber;
  numbers: YearNumber[];
  best: YearNumber | null;
  months: YearNumber[];
}

/** A colour of the app's style sheet as a value: a canvas does not know `var()`. */
function resolved(color: string): string {
  const probe = document.createElement("span");
  probe.style.color = color;
  document.body.append(probe);
  const value = getComputedStyle(probe).color;
  probe.remove();
  return value || color;
}

export async function yearPng(
  blade: YearBlade,
  text: YearText,
  heats: readonly (Heat | null)[],
): Promise<Uint8Array> {
  const [pattern, logo] = await Promise.all([
    bladePicture(blade),
    loadBrandLogo(CARD_LOGO_SIZE),
    fontsReady(),
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = YEAR_WIDTH;
  canvas.height = YEAR_HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("blade: no 2d context");
  const palette = cardPalette();
  const steel = bladePalette();
  context.fillStyle = palette.bg;
  context.fillRect(0, 0, YEAR_WIDTH, YEAR_HEIGHT);

  const write = (value: string, x: number, y: number, font: string, color: string) => {
    context.font = font;
    context.fillStyle = color;
    context.fillText(value, x, y);
  };
  context.textBaseline = "alphabetic";
  context.textAlign = "left";
  write(text.title, MARGIN, 96, `500 44px ${NUMBER_FONT}`, palette.text);
  write(text.hero.value, MARGIN - 4, 296, `300 196px ${NUMBER_FONT}`, palette.text);
  write(text.hero.label, MARGIN, 336, `400 20px ${TEXT_FONT}`, palette.soft);
  // The numbers end on the right edge, on the lines of the huge one.
  const column = 168;
  text.numbers.forEach((number, index) => {
    const x = YEAR_WIDTH - MARGIN - (text.numbers.length - index) * column + 24;
    write(number.value, x, 296, `300 64px ${NUMBER_FONT}`, palette.text);
    write(number.label, x, 336, `400 18px ${TEXT_FONT}`, palette.soft);
  });

  context.save();
  context.translate(MARGIN, BLADE_Y);
  context.scale(SCALE, SCALE);
  context.save();
  context.shadowColor = palette.shade;
  context.shadowBlur = 40;
  context.shadowOffsetY = 30;
  context.fillStyle = palette.bg;
  bladePath(context);
  context.fill();
  context.restore();
  drawBlade(context, blade, pattern, steel);
  context.restore();

  const most = Math.max(1, ...blade.weeks.map((week) => week.battles));
  blade.weeks.forEach((week, index) => {
    const { x, width } = weekPlace(blade, week.week);
    const height = 4 + (week.battles / most) * BARS_HEIGHT;
    const fill = context.createLinearGradient(0, BARS_Y, 0, BARS_Y + height);
    fill.addColorStop(0, steel.steel);
    fill.addColorStop(1, resolved(tempColor(heats[index])));
    context.fillStyle = fill;
    context.fillRect(MARGIN + (x + 2) * SCALE, BARS_Y, (width - 5) * SCALE, height);
  });
  const first = MARGIN + weekPlace(blade, 0).x * SCALE;
  text.months.forEach((month, index) => {
    const x = first + (index * (YEAR_WIDTH - MARGIN - first)) / 12;
    write(month.value, x, 780, `300 34px ${NUMBER_FONT}`, palette.text);
    write(month.label, x, 806, `400 16px ${TEXT_FONT}`, palette.muted);
  });

  const bottom = YEAR_HEIGHT - 32;
  drawBrand(context, logo, MARGIN, bottom, palette.text);
  context.textBaseline = "alphabetic";
  if (text.best) {
    context.textAlign = "right";
    write(text.best.label, YEAR_WIDTH - MARGIN, bottom - 12, `400 18px ${TEXT_FONT}`, palette.soft);
    const width = context.measureText(text.best.label).width;
    write(
      text.best.value,
      YEAR_WIDTH - MARGIN - width - 14,
      bottom - 10,
      `300 40px ${NUMBER_FONT}`,
      palette.accent,
    );
  }
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("blade: the picture was not encoded");
  return new Uint8Array(await blob.arrayBuffer());
}

export async function saveYear(
  blade: YearBlade,
  text: YearText,
  heats: readonly (Heat | null)[],
): Promise<boolean> {
  return api.exportYearBlade(blade.year, await yearPng(blade, text, heats));
}
