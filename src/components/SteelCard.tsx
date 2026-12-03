/**
 * The session card as a plate of steel (spec 36 B8): seven generated pictures, one per state of
 * the session's temperature, laid over each other; a change of state is a cross-fade of their
 * opacity. Hot and glowing plates pulse a soft glow at the right end; frosted and frozen ones
 * glint a few single crystals. Nothing travels across the card. The layers are hidden from
 * readers: the temperature is said in words next to the numbers.
 */
import type { CSSProperties, ReactNode } from "react";
import { STEEL_STATES, steelState, type Heat, type SteelState } from "../lib/ember";
import { prefersReducedMotion } from "../lib/motion";

/** Single crystals that glint on a cold plate: at most five. */
export const GLINTS: Partial<Record<SteelState, number>> = { frosted: 3, frozen: 5 };
/** Their places on the frost, in percent of the card (the right end, fixed: no chance). */
const GLINT_PLACES = [
  [91, 24],
  [82, 66],
  [96, 58],
  [74, 34],
  [69, 78],
] as const;
const PULSING: readonly SteelState[] = ["hot", "glowing"];

export function SteelCard({
  heat,
  calm = false,
  className = "",
  children,
  ...rest
}: {
  /** The session's temperature; null (no reference, fewer than three battles) is clean steel. */
  heat: Heat | null;
  /** Overview's calmer card: the plate alone, without the pulse and the glints. */
  calm?: boolean;
  className?: string;
  children: ReactNode;
  "aria-labelledby"?: string;
  "aria-label"?: string;
}) {
  const state = steelState(heat);
  const glints = calm || prefersReducedMotion() ? 0 : (GLINTS[state] ?? 0);
  return (
    <section className={`steel-card ${className}`.trim()} data-steel={state} {...rest}>
      <span className="steel-layers" aria-hidden="true">
        {STEEL_STATES.map((layer) => (
          <span
            key={layer}
            className="steel-layer"
            data-layer={layer}
            data-on={layer === state ? "true" : undefined}
          />
        ))}
        {!calm && PULSING.includes(state) && <span className="steel-pulse" />}
      </span>
      {glints > 0 && (
        <span className="steel-glints" aria-hidden="true">
          {GLINT_PLACES.slice(0, glints).map(([left, top], index) => (
            <span
              key={index}
              className="steel-glint"
              style={{ left: `${left}%`, top: `${top}%`, "--glint-index": index } as CSSProperties}
            />
          ))}
        </span>
      )}
      <div className="steel-card-body">{children}</div>
    </section>
  );
}
