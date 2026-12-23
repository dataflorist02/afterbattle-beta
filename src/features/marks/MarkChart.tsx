/**
 * The last battles of a tank as the line of its mark (spec 38, stage 6): the lines of the three
 * marks, now as the screen's one hot spot, and the dotted way to the next mark with the number of
 * battles or the average it takes. A battle is read by the pointer or the keyboard and opens.
 */
import { useBars } from "../../hooks/useBars";
import { useLanguage } from "../../i18n/language";
import { relativeDay } from "../../lib/dates";
import { formatNumber, signedNumber } from "../../lib/format";
import { formatMark, markPlot, neededAverage } from "../../lib/moe";
import { countOf } from "../../lib/plural";
import type { MoeBattle, MoeTank } from "../../types";
import { ChartViews, type ViewSwitch } from "./ChartViews";

const share = (value: number) => `${Math.round(value * 10_000) / 100}%`;
/** Closer than this above a mark's line, the word "now" stands over the line, not on it. */
const NOW_CLEARANCE = 0.16;

export function MarkChart({
  battles,
  tank,
  views,
  onOpen,
}: {
  /** The oldest first; at least one. */
  battles: readonly MoeBattle[];
  tank: MoeTank;
  views: ViewSwitch;
  onOpen: (battleId: string) => void;
}) {
  const { language, tr } = useLanguage();
  const { chart, read, leave, bar } = useBars(battles.map((battle) => battle.battleId));
  const { lines, points, target } = markPlot(battles, tank);
  const now = points[points.length - 1];
  const step = points.length > 1 ? points[1].x : 0.02;
  const words = (battle: MoeBattle) =>
    [
      relativeDay(battle.battleTime, Date.now(), language),
      battle.result !== null && tr("markResult", { value: formatNumber(battle.result, language) }),
      formatMark(battle.percent),
      battle.averageChange !== null &&
        tr("markAverageChange", { value: signedNumber(battle.averageChange, language) }),
    ]
      .filter(Boolean)
      .join(", ");
  const reading = battles.find((battle) => battle.battleId === read);
  const count = countOf(battles.length, "bitwa", language);
  const nowOver = lines.some((line) => now.y >= line.y && now.y - line.y < NOW_CLEARANCE);
  return (
    <section className="tank-part" aria-label={tr("markChart")}>
      <div className="tank-chart-head">
        <ChartViews {...views} />
        <span className="tank-reading">{reading && words(reading)}</span>
      </div>
      <div
        ref={chart}
        className="mark-chart"
        role="group"
        aria-label={`${tr("markChart")}, ${count}`}
        onPointerLeave={leave}
      >
        {lines.map((line, index) => (
          <span
            key={line.percent}
            className="mark-line"
            data-next={line.next ? "true" : undefined}
            style={{ bottom: share(line.y) }}
          >
            <b>{`${line.percent}%`}</b>
            <span className="label-13">{countOf(index + 1, "odznaka", language)}</span>
          </span>
        ))}
        <div className="mark-plot">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <polyline
              className="mark-path"
              points={points.map((point) => `${point.x * 100},${100 - point.y * 100}`).join(" ")}
            />
            {target && (
              <line
                className="mark-way"
                x1={now.x * 100}
                y1={100 - now.y * 100}
                x2={target.x * 100}
                y2={100 - target.y * 100}
              />
            )}
          </svg>
          {battles.map((battle, index) => (
            <button
              key={battle.battleId}
              type="button"
              className="mark-bar"
              aria-label={words(battle)}
              style={{ left: share(points[index].x - step / 2), width: share(step) }}
              onClick={() => onOpen(battle.battleId)}
              {...bar(battle.battleId, index)}
            >
              <span style={{ bottom: share(points[index].y) }} />
            </button>
          ))}
          {target && (
            <span
              className="mark-target label-13"
              style={{ left: share(target.x), bottom: share(target.y) }}
            >
              <span>
                {tank.battlesToNext === null
                  ? tr("markAverage", { value: neededAverage(tank, language) })
                  : tr("markBattles", { count: tank.battlesToNext })}
              </span>
            </span>
          )}
          <span
            className="mark-now label-13"
            data-over={nowOver ? "true" : undefined}
            style={{ left: share(now.x), bottom: share(now.y) }}
          >
            <span>{tr("markNow")}</span>
          </span>
        </div>
      </div>
      {battles.length > 1 && (
        <p className="mark-ago label-13 quiet" aria-hidden="true">
          {tr("tankChartAgo", { count: battles.length })}
        </p>
      )}
    </section>
  );
}
