/**
 * The last battles of a tank as bars (spec 38, stage 5), the oldest on the left: the height is
 * the damage, the end has the colour of the battle's temperature, the line is the player's own
 * average on the tank, named above the chart. The best battle, when it is
 * warmer than usual, is the screen's one hot spot. The
 * bar under the pointer or the focus is read above the chart, a click opens its battle.
 */
import { useBars } from "../../hooks/useBars";
import { useLanguage } from "../../i18n/language";
import { relativeDay } from "../../lib/dates";
import { heatAgainst, tempBar } from "../../lib/ember";
import { formatNumber } from "../../lib/format";
import { outcomeKey } from "../../lib/outcome";
import { countOf } from "../../lib/plural";
import type { VehicleBattle } from "../../types";
import { ChartViews, type ViewSwitch } from "../marks/ChartViews";

/** A chart of fewer battles keeps the bars of thirty. */
const MIN_COLUMNS = 30;

const percent = (share: number) => `${Math.round(share * 1000) / 10}%`;

/** The most damage, the newest of equal ones; none unless it is warmer than usual. */
function hotBattle(battles: readonly VehicleBattle[], average: number | null): string | null {
  let best: VehicleBattle | null = null;
  for (const battle of battles) if (!best || battle.damage >= best.damage) best = battle;
  return heatAgainst(best?.damage, average)?.temperature === "warmer" ? best!.battleId : null;
}

export function TankChart({
  battles,
  average,
  views,
  onOpen,
}: {
  /** The oldest first. */
  battles: readonly VehicleBattle[];
  /** The player's own average on the tank; null below the sample a comparison needs. */
  average: number | null;
  views: ViewSwitch;
  onOpen: (battleId: string) => void;
}) {
  const { language, tr } = useLanguage();
  const { chart, read, leave, bar } = useBars(battles.map((battle) => battle.battleId));
  const top = Math.max(1, average ?? 0, ...battles.map((battle) => battle.damage));
  const hot = hotBattle(battles, average);
  const width = percent(battles.length / Math.max(MIN_COLUMNS, battles.length));
  const words = (battle: VehicleBattle) =>
    [
      relativeDay(battle.battleTime, Date.now(), language),
      battle.mapName,
      formatNumber(battle.damage, language),
      tr(outcomeKey(battle.outcome)).toLocaleLowerCase(language),
    ]
      .filter(Boolean)
      .join(", ");
  const reading = battles.find((battle) => battle.battleId === read);
  const count = countOf(battles.length, "bitwa", language);
  return (
    <section className="tank-part" aria-label={tr("tankChart")}>
      <div className="tank-chart-head">
        <ChartViews {...views} />
        {average !== null && (
          <span className="tank-average">
            {tr("tankAverage", { value: formatNumber(average, language) })}
          </span>
        )}
        <span className="tank-reading">{reading && words(reading)}</span>
      </div>
      <div
        ref={chart}
        className="tank-chart"
        role="group"
        aria-label={`${tr("tankChart")}, ${count}`}
        onPointerLeave={leave}
      >
        <div className="tank-bars" style={{ width }}>
          {battles.map((battle, index) => (
            <button
              key={battle.battleId}
              type="button"
              className="tank-bar"
              data-hot={battle.battleId === hot ? "true" : undefined}
              aria-label={words(battle)}
              onClick={() => onOpen(battle.battleId)}
              {...bar(battle.battleId, index)}
            >
              <span
                style={{
                  height: percent(battle.damage / top),
                  background: tempBar(heatAgainst(battle.damage, average), "0deg"),
                }}
              />
            </button>
          ))}
        </div>
        {average !== null && (
          <span
            className="tank-average-line"
            aria-hidden="true"
            style={{ bottom: percent(average / top) }}
          />
        )}
      </div>
      <p className="tank-ends label-13 quiet" aria-hidden="true" style={{ width }}>
        {battles.length > 1 && <span>{tr("tankChartAgo", { count: battles.length })}</span>}
        <span>{tr("tankChartLatest")}</span>
      </p>
    </section>
  );
}
