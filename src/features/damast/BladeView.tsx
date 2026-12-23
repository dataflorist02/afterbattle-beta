/** The blade of a year on the screen: raw steel first, then its pattern. */
import { useEffect, useRef } from "react";
import { useLanguage } from "../../i18n/language";
import type { YearBlade } from "../../types";
import { BLADE_HEIGHT, BLADE_WIDTH, bladeKey, drawBlade } from "./blade";
import { BLADE_SCALE, bladePalette, bladePicture } from "./bladePicture";

export function BladeView({ blade }: { blade: YearBlade }) {
  const { tr } = useLanguage();
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef(blade);
  latest.current = blade;
  const key = bladeKey(blade);
  useEffect(() => {
    let live = true;
    const paint = (pattern: HTMLCanvasElement | null) => {
      const context = canvas.current?.getContext("2d");
      if (!live || !context) return;
      context.save();
      context.clearRect(0, 0, BLADE_WIDTH * BLADE_SCALE, BLADE_HEIGHT * BLADE_SCALE);
      context.scale(BLADE_SCALE, BLADE_SCALE);
      drawBlade(context, latest.current, pattern, bladePalette());
      context.restore();
    };
    paint(null);
    // Without its pattern the blade stays raw steel.
    bladePicture(latest.current).then(paint, () => undefined);
    return () => {
      live = false;
    };
  }, [key]);
  return (
    <canvas
      ref={canvas}
      className="blade"
      role="img"
      aria-label={tr("yearBlade", { year: blade.year })}
      width={BLADE_WIDTH * BLADE_SCALE}
      height={BLADE_HEIGHT * BLADE_SCALE}
    />
  );
}
