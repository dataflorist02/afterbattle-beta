/**
 * The battles of History day by day (spec 38, stage 3): a day with its battles and average, then
 * rows of 44 px: the result as a dot, the damage as a bar and a number, the tank, the map, the
 * assist, how long the tank stood and the time.
 */
import { Fragment } from "react";
import { useLanguage } from "../i18n/language";
import { dayKey, relativeDay } from "../lib/dates";
import { tempBar, type Heat } from "../lib/ember";
import { daysBetween, formatDuration, formatNumber, formatTime } from "../lib/format";
import { outcomeKey } from "../lib/outcome";
import { countOf } from "../lib/plural";
import type { BattleHistoryItem, HistoryTotals } from "../types";
import { useTankLabel } from "./TankName";
import { VehicleImage } from "./ui";

const NO_ROWS: ReadonlySet<string> = new Set();
/** The longest bar's share of the column; the number stands behind it. */
const BAR_SHARE = 78;

/** Consecutive rows of the same calendar day, newest first as the page gives them. */
export function groupByDay<T extends { battleTime: number }>(
  items: T[],
  now: number,
): { days: number; items: T[] }[] {
  const groups: { days: number; items: T[] }[] = [];
  for (const item of items) {
    const days = daysBetween(item.battleTime, now);
    const last = groups[groups.length - 1];
    if (last && last.days === days) last.items.push(item);
    else groups.push({ days, items: [item] });
  }
  return groups;
}

export function HistoryRows({
  items,
  days = [],
  highestDamage = null,
  onOpenBattle,
  now = Date.now(),
  entering = NO_ROWS,
  heat = () => null,
  hotId = null,
}: {
  items: BattleHistoryItem[];
  /** The whole days of the battles that match, not only of the rows loaded. */
  days?: HistoryTotals["days"];
  /** The scale of the bars: the highest damage of the battles that match. */
  highestDamage?: number | null;
  onOpenBattle: (battleId: string) => void;
  now?: number;
  /** Rows that just arrived. */
  entering?: ReadonlySet<string>;
  /** Spec 33 §3: a row's damage against the player's own average on its tank. */
  heat?: (item: BattleHistoryItem) => Heat | null;
  /** The record of the rows shown: the screen's one hot spot. */
  hotId?: string | null;
}) {
  const { language, tr } = useLanguage();
  const label = useTankLabel();
  const summaries = new Map(days.map((day) => [day.day, day]));
  const scale = Math.max(1, highestDamage ?? 0, ...items.map((item) => item.damage ?? 0));
  const life = (item: BattleHistoryItem) =>
    item.survived ? tr("historySurvived") : formatDuration(item.lifeTimeSeconds);
  return (
    <section className="history-rows" aria-label={tr("historyBattles")}>
      <div className="hrow-head label-13 quiet" aria-hidden="true">
        <span />
        <span>{tr("historyColDamage")}</span>
        <span>{tr("historyColTank")}</span>
        <span>{tr("historyColMap")}</span>
        <span className="right">{tr("historyColAssist")}</span>
        <span className="right">{tr("historyColLife")}</span>
        <span className="right hrow-time">{tr("historyColTime")}</span>
      </div>
      {groupByDay(items, now).map((group) => {
        const at = group.items[0].battleTime;
        const summary = summaries.get(dayKey(at));
        return (
          <Fragment key={`${group.days}-${group.items[0].battleId}`}>
            <div className="day-header">
              <h2 className="lead">{relativeDay(at, now, language)}</h2>
              {summary && (
                <span className="label">{countOf(summary.battles, "bitwa", language)}</span>
              )}
              {summary && summary.averageDamage !== null && (
                <span className="label">
                  {tr("historyDayAverage", {
                    value: formatNumber(summary.averageDamage, language),
                  })}
                </span>
              )}
            </div>
            <ul className="hrow-list">
              {group.items.map((item) => {
                const tank = label(item.vehicleKey, item.tankName);
                const map = item.mapName ?? "—";
                const temperature = heat(item);
                const hot = item.battleId === hotId;
                return (
                  <li
                    key={item.battleId}
                    data-flip={item.battleId}
                    className={entering.has(item.battleId) ? "row-enter" : undefined}
                  >
                    <button
                      type="button"
                      className="hrow"
                      aria-label={`${tr("tileLabel", {
                        result: tr(outcomeKey(item.outcome)),
                        damage: formatNumber(item.damage, language),
                        map,
                        tank: tank.full,
                      })}, ${formatTime(item.battleTime, language)}`}
                      onClick={() => onOpenBattle(item.battleId)}
                    >
                      <span
                        className="result-dot"
                        aria-hidden="true"
                        data-win={item.outcome === "victory" ? "true" : undefined}
                        data-hot={hot ? "true" : undefined}
                      />
                      <span className="hrow-damage">
                        <span
                          className="hrow-bar"
                          data-temp={temperature?.temperature}
                          style={{
                            width: `${Math.round(((item.damage ?? 0) / scale) * BAR_SHARE * 10) / 10}%`,
                            background: tempBar(temperature),
                          }}
                        />
                        <span
                          className={hot ? "big big-30 glow" : "big big-30"}
                          data-number={item.battleId}
                        >
                          {formatNumber(item.damage, language)}
                        </span>
                      </span>
                      <span className="hrow-tank">
                        <VehicleImage vehicleKey={item.vehicleKey} label={tank.full} />
                        <span className="truncate" title={tank.full}>
                          {tank.short}
                        </span>
                      </span>
                      <span className="truncate label" title={map}>
                        {map}
                      </span>
                      <span className="big big-30 right">
                        {formatNumber(item.assist, language)}
                      </span>
                      <span className="label right hrow-life">{life(item)}</span>
                      <span className="quiet right hrow-time">
                        {formatTime(item.battleTime, language)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Fragment>
        );
      })}
    </section>
  );
}
