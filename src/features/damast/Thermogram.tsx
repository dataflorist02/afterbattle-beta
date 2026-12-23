/**
 * The last sessions as a thermogram (spec 38, stage 3): a bar up for a warmer session, down for a
 * cooler one, oldest on the left. The bar under the pointer or the focus is read under the
 * chart; the chart is one stop of the Tab key, the arrows move along it, a click opens.
 */
import { TEMPERATURE_KEYS } from "../../components/Ember";
import { useBars } from "../../hooks/useBars";
import { useLanguage } from "../../i18n/language";
import { relativeDay } from "../../lib/dates";
import { tempColor } from "../../lib/ember";
import { signedPercent } from "../../lib/format";
import { countOf } from "../../lib/plural";
import type { Plated } from "./DamastTile";

/** The columns of a full chart; fewer sessions take their share of the width. */
const COLUMNS = 60;
const BAR_MIN = 3;
const BAR_MAX = 64;
/** Pixels of a bar for one percent of difference. */
const BAR_PER_PERCENT = 1.5;

export function Thermogram({
  sessions,
  onOpen,
}: {
  /** Newest first. */
  sessions: readonly Plated[];
  onOpen: (sessionId: string) => void;
}) {
  const { language, tr } = useLanguage();
  const bars = [...sessions].reverse().map(({ damast: { session }, stats }) => {
    const { heat } = stats;
    const change = heat?.change ?? 0;
    return {
      id: session.id,
      heat,
      side: change < 0 ? "down" : "up",
      height: Math.max(BAR_MIN, Math.min(BAR_MAX, Math.abs(change) * BAR_PER_PERCENT)),
      words: [
        relativeDay(session.startedAt, Date.now(), language),
        countOf(stats.count, "bitwa", language),
        tr(heat ? TEMPERATURE_KEYS[heat.temperature] : "tempNone"),
        ...(heat ? [signedPercent(Math.round(change))] : []),
      ],
    };
  });
  const { chart, read, leave, bar: props } = useBars(bars.map((bar) => bar.id));
  const reading = bars.find((bar) => bar.id === read);
  return (
    <section
      className="thermo"
      aria-label={tr("historyThermogram", { count: bars.length })}
      style={{ width: `${Math.round((bars.length / COLUMNS) * 1000) / 10}%` }}
      onPointerLeave={leave}
    >
      <div ref={chart} className="thermo-chart">
        {bars.map((bar, index) => (
          <button
            key={bar.id}
            type="button"
            className="thermo-bar"
            data-side={bar.side}
            aria-label={bar.words.join(", ")}
            onClick={() => onOpen(bar.id)}
            {...props(bar.id, index)}
          >
            <span
              style={{
                height: `${bar.height}px`,
                background: `linear-gradient(${bar.side === "up" ? "0deg" : "180deg"}, var(--temp-steel-low), ${tempColor(bar.heat)})`,
              }}
            />
          </button>
        ))}
      </div>
      <p className="thermo-ends label-13 quiet" aria-hidden="true">
        <span data-end>{tr("historyThermogramAgo", { count: bars.length })}</span>
        <span className="thermo-reading">{reading?.words.join(", ")}</span>
        <span data-end>{tr("historyThermogramLatest")}</span>
      </p>
    </section>
  );
}
