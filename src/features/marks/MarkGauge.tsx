/** The percent of a mark as a steel bar with the three marks on it, the next one brighter. */
import { MARK_THRESHOLDS } from "../../lib/moe";
import type { MoeTank } from "../../types";

export function MarkGauge({ tank }: { tank: MoeTank }) {
  return (
    <span className="mark-gauge" aria-hidden="true">
      <span style={{ width: `${tank.percent}%` }} />
      {MARK_THRESHOLDS.map((percent) => (
        <i
          key={percent}
          data-next={percent === tank.next ? "true" : undefined}
          style={{ left: `${percent}%` }}
        />
      ))}
    </span>
  );
}
