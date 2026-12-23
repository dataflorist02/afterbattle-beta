/**
 * A cut of finished Damast steel (spec 38, stage 3: the goals of the week, the plates of a
 * challenge). Drawn once by the worker with the window in front (never while the game is) and
 * kept for the next time; the same pattern as a session's plate, at the scale of `width`.
 */
import { useEffect, useRef } from "react";
import { renderStill } from "./engine";
import { inFront } from "./front";
import { PLATE_WIDTH } from "./pattern";
import type { PlateBattle } from "./stats";

const cuts = new Map<string, Promise<Uint8ClampedArray<ArrayBuffer> | undefined>>();

function cut(plate: readonly PlateBattle[], width: number, height: number) {
  const key = `${width}x${height}:${JSON.stringify(plate)}`;
  const known = cuts.get(key);
  if (known) return known;
  const drawn = inFront()
    .then(() => renderStill(plate, width, height, "pixels", 1, (height * PLATE_WIDTH) / width))
    .then(({ pixels }) => pixels as Uint8ClampedArray<ArrayBuffer> | undefined);
  cuts.set(key, drawn);
  drawn.catch(() => cuts.delete(key));
  return drawn;
}

export function SteelCut({
  plate,
  width,
  height,
}: {
  plate: readonly PlateBattle[];
  /** In CSS pixels; the canvas keeps this size, its parent cuts it. */
  width: number;
  height: number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const battles = JSON.stringify(plate);
  useEffect(() => {
    let live = true;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const [w, h] = [Math.round(width * ratio), Math.round(height * ratio)];
    cut(JSON.parse(battles), w, h).then(
      (pixels) => {
        const target = canvas.current;
        if (!live || !target || !pixels) return;
        target.width = w;
        target.height = h;
        const context = target.getContext("2d");
        if (!context) return;
        const image = context.createImageData(w, h);
        image.data.set(pixels);
        context.putImageData(image, 0, 0);
      },
      // Without its pattern the steel stays plain (its colour is in the style sheet).
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [battles, width, height]);
  return <canvas ref={canvas} aria-hidden="true" style={{ width: `${width}px` }} />;
}
