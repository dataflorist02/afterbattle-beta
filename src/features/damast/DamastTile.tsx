/**
 * A session of History as its plate (spec 38, stage 3): the pattern, the day and the average
 * damage, the battles and the temperature. The picture comes from the cache in the app's data
 * folder; one missing there (an old session, a new algorithm version) is drawn once in the
 * worker and kept. Only the warmest session shown glows.
 */
import { useAsync } from "../../hooks/useAsync";
import { useLanguage } from "../../i18n/language";
import type { UiKey } from "../../i18n/ui";
import { relativeDay } from "../../lib/dates";
import { tempColor, type Temperature } from "../../lib/ember";
import { formatNumber } from "../../lib/format";
import { countOf } from "../../lib/plural";
import type { DamastSession } from "../../types";
import type { DamastStats } from "./stats";
import { plateTile, tileKey } from "./tiles";

const TEMPERATURE_WORDS: Record<Temperature, UiKey> = {
  warmer: "damastWarmer",
  usual: "damastUsual",
  cooler: "damastCooler",
};

export interface Plated {
  damast: DamastSession;
  stats: DamastStats;
}

/** The warmest session, the newest of equal ones; null when none has a temperature. */
export function warmestSession(items: readonly Plated[]): string | null {
  let best: Plated | null = null;
  for (const item of items) {
    const change = item.stats.heat?.change;
    if (change !== undefined && (best === null || change > best.stats.heat!.change)) best = item;
  }
  return best?.damast.session.id ?? null;
}

export function DamastTile({
  item: { damast, stats },
  hot,
  onOpen,
}: {
  item: Plated;
  hot: boolean;
  onOpen: () => void;
}) {
  const { language, tr } = useLanguage();
  const tile = useAsync(() => plateTile(stats.plate), [tileKey(stats.plate)], { keepData: true });
  const url = tile.state.status === "ready" ? tile.state.data : null;
  return (
    <button
      type="button"
      className="damast-tile"
      data-temp={stats.heat?.temperature}
      onClick={onOpen}
    >
      {url ? (
        <img
          className="damast-tile-image"
          data-plate={damast.session.id}
          src={url}
          alt=""
          decoding="async"
          loading="lazy"
        />
      ) : (
        // Spec 35 P19: the plate's reserved box is a skeleton until its picture is there.
        <span className="damast-tile-image skeleton-area" aria-hidden="true" />
      )}
      <span className="damast-tile-line">
        <span data-part>{relativeDay(damast.session.startedAt, Date.now(), language)}</span>{" "}
        <span
          className={hot ? "big big-30 glow" : "big big-30"}
          data-number={damast.session.id}
          data-part
        >
          {formatNumber(damast.averageDamage, language)}
        </span>
      </span>{" "}
      <span className="damast-tile-line label-13 quiet">
        <span data-part>{countOf(stats.count, "bitwa", language)}</span>{" "}
        {stats.heat && (
          <span className="temp" data-part>
            <span
              className="temp-point"
              aria-hidden="true"
              style={{ background: tempColor(stats.heat) }}
            />
            {tr(TEMPERATURE_WORDS[stats.heat.temperature])}
          </span>
        )}
      </span>
    </button>
  );
}
