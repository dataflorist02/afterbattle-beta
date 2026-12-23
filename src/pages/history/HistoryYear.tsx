/**
 * History → "Rok 2026" (spec 38, stage 7): the year as a blade of Damast steel. A week is a zone
 * of its pattern, the line of hardening is the temperature of the weeks, the hot spot the best
 * battle; under it the battles of every week and month. The rest of a running year is raw steel.
 */
import type { ReactNode } from "react";
import { api } from "../../api";
import { useDataVersion } from "../../app/dataVersion";
import { TEMPERATURE_KEYS } from "../../components/Ember";
import { ErrorNote, Foot, ScreenHead, type HeadNumber } from "../../components/layout";
import { useTankLabel } from "../../components/TankName";
import { TabPanel } from "../../components/TitleTabs";
import { BladeView } from "../../features/damast/BladeView";
import { BLADE_WIDTH, weekPlace } from "../../features/damast/blade";
import { saveYear } from "../../features/damast/bladeCard";
import { SavePicture } from "../../features/damast/SavePicture";
import { MIN_TEMPERATURE_BATTLES } from "../../features/damast/stats";
import { useAsync } from "../../hooks/useAsync";
import { useBars } from "../../hooks/useBars";
import { useLanguage } from "../../i18n/language";
import { dateInWords, monthIn, monthShort } from "../../lib/dates";
import { heatOf, tempColor, type Heat } from "../../lib/ember";
import { NBSP, formatNumber, formatPercent, signedPercent } from "../../lib/format";
import { countOf, pluralWord } from "../../lib/plural";
import type { BladeWeek, YearBlade } from "../../types";

/** The highest bar, and what the shortest one has on top of its share, in pixels. */
const BAR_HEIGHT = 108;
const BAR_LEAST = 4;

const weekHeat = (week: BladeWeek): Heat | null =>
  week.result === null || week.countedBattles < MIN_TEMPERATURE_BATTLES
    ? null
    : heatOf(Math.round((week.result - 1) * 100 * 1e6) / 1e6);

function Weeks({ blade }: { blade: YearBlade }) {
  const { language, tr } = useLanguage();
  const { chart, read, leave, bar } = useBars(blade.weeks.map((week) => String(week.week)));
  const most = Math.max(1, ...blade.weeks.map((week) => week.battles));
  const words = (week: BladeWeek) => {
    const heat = weekHeat(week);
    return [
      tr("yearWeekFrom", { day: dateInWords(week.startsAt, Date.now(), language) }),
      countOf(week.battles, "bitwa", language),
      heat && tr(TEMPERATURE_KEYS[heat.temperature]),
    ]
      .filter(Boolean)
      .join(", ");
  };
  const reading = blade.weeks.find((week) => String(week.week) === read);
  return (
    <>
      <div
        ref={chart}
        className="year-weeks"
        role="group"
        aria-label={tr("yearWeeks")}
        onPointerLeave={leave}
      >
        {blade.weeks.map((week, index) => {
          const { x, width } = weekPlace(blade, week.week);
          return (
            <span
              key={week.week}
              role="img"
              className="year-week"
              aria-label={words(week)}
              style={{
                left: `${(x / BLADE_WIDTH) * 100}%`,
                width: `${(width / BLADE_WIDTH) * 100}%`,
              }}
              {...bar(String(week.week), index)}
            >
              <span
                style={{
                  height: `${BAR_LEAST + (week.battles / most) * BAR_HEIGHT}px`,
                  background: `linear-gradient(var(--temp-steel-low), ${tempColor(weekHeat(week))})`,
                }}
              />
            </span>
          );
        })}
      </div>
      <p className="year-reading label-13">{reading && words(reading)}</p>
    </>
  );
}

/** The numbers of a year, for the screen and for its picture. */
function useYearNumbers(blade: YearBlade) {
  const { language, tr } = useLanguage();
  const { totals, months } = blade;
  const today = new Date();
  // The months to come of the running year have no number yet.
  const begun = blade.year === today.getFullYear() ? today.getMonth() : 11;
  const numbers = [
    {
      value: formatNumber(totals.sessions, language),
      label: pluralWord(totals.sessions, "sesja", language),
    },
    { value: formatPercent(totals.winRate, language), label: tr("figureWins") },
    ...(totals.wn8 === null ? [] : [{ value: formatNumber(totals.wn8, language), label: "WN8" }]),
    ...(blade.lifeSeconds === null
      ? []
      : [
          {
            value: `${formatNumber(Math.round(blade.lifeSeconds / 3_600), language)}${NBSP}h`,
            label: tr("yearInBattles"),
          },
        ]),
  ];
  return {
    hero: {
      value: formatNumber(totals.battles, language),
      label: pluralWord(totals.battles, "bitwa", language),
    },
    numbers,
    months: months.map((count, month) => ({
      value: month > begun ? "—" : formatNumber(count, language),
      label: monthShort(month, language),
    })),
    best: blade.best && {
      value: formatNumber(blade.best.damage, language),
      label: tr("yearBest", { day: dateInWords(blade.best.battleTime, Date.now(), language) }),
    },
  };
}

function Year({
  title,
  facts,
  blade,
}: {
  title: ReactNode;
  facts: readonly ReactNode[];
  blade: YearBlade;
}) {
  const { language, tr } = useLanguage();
  const label = useTankLabel();
  const { hero, numbers, months, best } = useYearNumbers(blade);
  const { mostPlayed, secondHalf, totals } = blade;
  const most = Math.max(...blade.months);
  const foot: HeadNumber[] = [
    ...(best ? [best] : []),
    ...(mostPlayed
      ? [
          {
            value: label(mostPlayed.vehicleKey, mostPlayed.tankName).short,
            label: countOf(mostPlayed.battles, "bitwa", language),
          },
        ]
      : []),
    secondHalf === null
      ? { value: formatNumber(totals.averageDamage, language), label: tr("figureDamage") }
      : { value: signedPercent(Math.round(secondHalf)), label: tr("yearSecondHalf") },
    {
      value: formatNumber(most, language),
      label: tr("yearMonth", { month: monthIn(blade.months.indexOf(most), language) }),
    },
  ];
  return (
    <>
      <ScreenHead title={title} facts={facts} hero={hero} numbers={numbers} />
      <TabPanel name="history" value="year">
        <BladeView blade={blade} />
        <Weeks blade={blade} />
        <div className="year-months">
          {months.map((month) => (
            <span key={month.label}>
              <span className="big big-30">{month.value}</span>{" "}
              <span className="label-13 quiet">{month.label}</span>
            </span>
          ))}
        </div>
        <Foot facts={foot}>
          <SavePicture
            action={tr("yearSave")}
            done={tr("yearSaved")}
            save={() =>
              saveYear(
                blade,
                { title: tr("historyYear", { year: blade.year }), hero, numbers, months, best },
                blade.weeks.map(weekHeat),
              )
            }
          />
        </Foot>
      </TabPanel>
    </>
  );
}

export function HistoryYear({
  title,
  year,
  years,
  onYear,
}: {
  title: ReactNode;
  year: number;
  /** The years with a blade, the newest first. */
  years: readonly number[];
  onYear: (year: number) => void;
}) {
  const { language, tr } = useLanguage();
  const version = useDataVersion();
  const { state, reload } = useAsync(() => api.yearBlade(year), [year], {
    keepData: true,
    refreshKey: version,
  });
  const choice = years.length > 1 && (
    <span role="group" aria-label={tr("yearChoice")} className="year-choice">
      {years.map((item) => (
        <button
          key={item}
          type="button"
          className="act"
          aria-pressed={item === year}
          onClick={() => onYear(item)}
        >
          {item}
        </button>
      ))}
    </span>
  );
  if (state.status !== "ready")
    return (
      <>
        <ScreenHead title={title} facts={[choice]} outline={state.status === "error" ? 0 : 4} />
        <TabPanel name="history" value="year">
          {state.status === "error" ? (
            <ErrorNote code={state.code} onRetry={reload} />
          ) : (
            <span className="outline outline-blade" aria-hidden="true" />
          )}
        </TabPanel>
      </>
    );
  const blade = state.data;
  const running = blade.year === new Date().getFullYear();
  return (
    <Year
      title={title}
      facts={[
        running &&
          blade.lastBattleAt !== null &&
          tr("yearUntil", { day: dateInWords(blade.lastBattleAt, Date.now(), language) }),
        choice,
      ]}
      blade={blade}
    />
  );
}
