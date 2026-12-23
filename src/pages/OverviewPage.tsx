/**
 * Overview (spec 38, stage 3): the averages of the last 100 battles against the 100 before, the
 * last session (its battles while it runs, its plate once it has ended), and three columns: the
 * goals of the week, the most played tanks, the highest percentiles. Every row opens its screen.
 * Only numbers the app already counts; no judging words (D20).
 */
import type { ReactNode } from "react";
import { api } from "../api";
import { useDataVersion } from "../app/dataVersion";
import { BattleRow } from "../components/BattleRow";
import {
  ErrorNote,
  HeadOutline,
  Screen,
  ScreenHead,
  Temperature,
  Wn8Off,
  type HeadNumber,
} from "../components/layout";
import { ReadReplays } from "../components/ReadReplays";
import { useTankLabel } from "../components/TankName";
import { DamastPlate } from "../features/damast/DamastPlate";
import { keptTile, tileKey } from "../features/damast/tiles";
import { damastBestBattleId, damastHeat, damastStats } from "../features/damast/stats";
import { useLiveTemperature } from "../features/live/store";
import { useAsync } from "../hooks/useAsync";
import { useLanguage } from "../i18n/language";
import { capitalized, dateInWords, sessionDay } from "../lib/dates";
import { tempColor } from "../lib/ember";
import {
  formatNumber,
  formatPercent,
  formatPercentile,
  formatTier,
  signedPercent,
} from "../lib/format";
import { countOf } from "../lib/plural";
import { tankHeat } from "../lib/tankHeat";
import { CLASS_KEYS } from "../lib/vehicleClass";
import { goalProgress, goalTitle, goalValue } from "../lib/weekGoals";
import type {
  AppSnapshot,
  DamastSession,
  RecentTotals,
  ReferenceCell,
  Session,
  SessionSummary,
} from "../types";

/** The plate of an ended session: a low cut of the pattern field. */
const PLATE_HEIGHT = 150;
/** Fewer battles before say nothing about a change. */
const MIN_PREVIOUS = 10;
const GROUPS_SHOWN = 3;

const ownPosition = (cell: ReferenceCell) =>
  cell.metrics.find((metric) => metric.metric === "damage")?.ownPosition ?? null;

/** One column under a line: its number with a label, then rows; it loads and fails on its own. */
function Column<T>({
  load,
  children,
}: {
  load: () => Promise<T>;
  children: (data: T) => ReactNode;
}) {
  const { tr } = useLanguage();
  const version = useDataVersion();
  const { state, reload } = useAsync(load, [], { keepData: true, refreshKey: version });
  return (
    <section className="fact">
      {state.status === "ready" ? (
        children(state.data)
      ) : state.status === "error" ? (
        <ErrorNote code={state.code} onRetry={reload} />
      ) : (
        <div role="status">
          <span className="visually-hidden">{tr("loading")}</span>
          <span className="outline outline-column" aria-hidden="true" />
        </div>
      )}
    </section>
  );
}

function ColumnTitle({ value, label }: { value: ReactNode; label: ReactNode }) {
  return (
    <h2 className="column-title">
      <span className="big big-44">{value}</span> <span className="label">{label}</span>
    </h2>
  );
}

function GoalsColumn({ onOpen }: { onOpen: () => void }) {
  const { language, tr } = useLanguage();
  const label = useTankLabel();
  return (
    <Column load={() => api.weeklyReport()}>
      {({ goals }) =>
        goals.length === 0 ? (
          <p className="quiet">{tr("ovGoalsNone")}</p>
        ) : (
          <>
            <ColumnTitle
              value={tr("figureOf", {
                value: goals.filter((goal) => goal.state === "achieved").length,
                count: goals.length,
              })}
              label={tr(goals.length === 1 ? "ovGoalOfWeek" : "ovGoalsOfWeek")}
            />
            {goals.map((goal) => (
              <button key={goal.kind} type="button" className="row-link" onClick={onOpen}>
                <span data-part>
                  {goalTitle(goal, label(goal.vehicleKey, goal.tankName).short, language, tr)}
                </span>
                <span className="big big-30" data-part>
                  {goalValue(goal, goal.current, language)}
                </span>
                <span className="goal-line" aria-hidden="true">
                  <span style={{ width: `${Math.round(goalProgress(goal) * 1000) / 10}%` }} />
                </span>
              </button>
            ))}
          </>
        )
      }
    </Column>
  );
}

function TanksColumn({
  recent,
  onOpenTank,
}: {
  recent: RecentTotals;
  onOpenTank: (vehicleId: number) => void;
}) {
  const { language, tr } = useLanguage();
  const label = useTankLabel();
  const [first] = recent.tanks;
  return (
    <Column
      load={() => Promise.all([api.vehicleHistoryOverview(), api.vehicleTemperatures()] as const)}
    >
      {([{ vehicles }, temperatures]) =>
        first && (
          <>
            <ColumnTitle
              value={label(first.vehicleKey, first.tankName).short}
              label={tr(recent.current.battles === 100 ? "ovTankOfHundred" : "ovTankOf", {
                count: first.battles,
                total: recent.current.battles,
              })}
            />
            {recent.tanks.map((tank) => {
              const known = vehicles.find((item) => item.vehicleId === tank.vehicleId);
              const vehicleClass = known?.vehicleClass.vehicleClass;
              const key = vehicleClass && CLASS_KEYS[vehicleClass]?.[1];
              const tier = formatTier(known?.tier ?? null) ?? "";
              const heat = tankHeat(temperatures.find((item) => item.vehicleId === tank.vehicleId));
              return (
                <button
                  key={tank.vehicleId}
                  type="button"
                  className="row-link"
                  onClick={() => onOpenTank(tank.vehicleId)}
                >
                  <span className="row-name">
                    <span
                      className="temp-point"
                      aria-hidden="true"
                      data-temp={heat?.temperature}
                      style={heat ? { background: tempColor(heat) } : { visibility: "hidden" }}
                    />
                    <span data-part>{label(tank.vehicleKey, tank.tankName).short}</span>
                    <span className="label-13 quiet" data-part>
                      {key ? `${tr(key)} ${tier}` : tier}
                    </span>
                  </span>
                  <span className="big big-30" data-part>
                    {formatNumber(tank.averageDamage, language)}
                  </span>
                </button>
              );
            })}
          </>
        )
      }
    </Column>
  );
}

function GroupsColumn({
  onOpenTank,
  onOpenTanks,
}: {
  onOpenTank: (vehicleId: number) => void;
  onOpenTanks: () => void;
}) {
  const { language, tr } = useLanguage();
  const label = useTankLabel();
  return (
    <Column
      load={() => Promise.all([api.referenceTables(), api.vehicleHistoryOverview()] as const)}
    >
      {([tables, { vehicles }]) => {
        const groups = tables.cells
          .flatMap((cell) => {
            const position = ownPosition(cell);
            return position === null ? [] : [{ cell, position }];
          })
          .sort((a, b) => b.position - a.position)
          .slice(0, GROUPS_SHOWN);
        if (groups.length === 0) return <p className="quiet">{tr("ovBackgroundNone")}</p>;
        return (
          <>
            <ColumnTitle
              value={formatPercentile(groups[0].position, language)}
              label={tr("ovPercentile")}
            />
            {groups.map(({ cell, position }) => {
              const [tank] = vehicles
                .filter(
                  (item) =>
                    item.tier === cell.tier && item.vehicleClass.vehicleClass === cell.vehicleClass,
                )
                .sort((a, b) => b.totalBattles - a.totalBattles);
              const tier = formatTier(cell.tier) ?? String(cell.tier);
              const key = CLASS_KEYS[cell.vehicleClass]?.[0];
              return (
                <button
                  key={`${cell.tier}-${cell.vehicleClass}`}
                  type="button"
                  className="row-link"
                  onClick={() => (tank ? onOpenTank(tank.vehicleId) : onOpenTanks())}
                >
                  <span className="row-name">
                    <span data-part>{key ? tr(key, { tier }) : tier}</span>
                    <span className="label-13 quiet" data-part>
                      {tank && label(tank.vehicleKey, tank.tankName).short}
                    </span>
                  </span>
                  <span className="big big-30" data-part>
                    {formatPercentile(position, language)}
                  </span>
                </button>
              );
            })}
          </>
        );
      }}
    </Column>
  );
}

interface LastSession {
  session: Session;
  summary: SessionSummary;
  damast: DamastSession | null;
}

function SessionPart({
  last: { session, summary, damast },
  onOpenPlate,
  onOpenSession,
  onOpenBattle,
}: {
  last: LastSession;
  onOpenPlate: (sessionId: string) => void;
  onOpenSession: (sessionId: string) => void;
  onOpenBattle: (battleId: string) => void;
}) {
  const { language, tr } = useLanguage();
  const active = session.status === "active";
  const stats = !active && damast ? damastStats(damast) : null;
  const battles = summary.battles
    .map((view) => ({ ...view.battle, battleId: view.battle.arenaId }))
    .sort((a, b) => a.battleTime - b.battleTime || a.arenaId.localeCompare(b.arenaId));
  const { averageDamage, analyzedBattles } = summary.metrics;
  // Spec 38, 4C: only a plate that was forged goes along; Session forges a new one itself.
  const plate = stats && stats.count > 0 ? stats.plate : null;
  const forged = useAsync(() => keptTile(plate), [plate && tileKey(plate)]);
  const travels = plate !== null && forged.state.status === "ready" && forged.state.data !== null;
  return (
    <section className="part-session">
      <button
        type="button"
        className="session-slab"
        onClick={() => (travels ? onOpenPlate : onOpenSession)(session.id)}
      >
        <span className="session-line">
          <span className="lead">
            {capitalized(sessionDay(session.startedAt, Date.now(), language))}
          </span>{" "}
          <span className="label">{countOf(analyzedBattles, "bitwa", language)}</span>{" "}
          {averageDamage !== null && (
            <span className="label">
              <span data-number={session.id}>{formatNumber(averageDamage, language)}</span>{" "}
              {tr("figureDamage")}
            </span>
          )}{" "}
          <Temperature heat={damastHeat(damast)} />{" "}
          {active && <span className="label">{tr("ovRunning")}</span>}
        </span>
        {plate && (
          // Forged once on Session; here the finished plate.
          <DamastPlate
            plate={plate}
            forge={false}
            label={tr("damastPlate")}
            height={PLATE_HEIGHT}
            sessionId={session.id}
          />
        )}
      </button>
      {active && battles.length > 0 && (
        <BattleRow battles={battles} best={damastBestBattleId(damast)} onOpen={onOpenBattle} />
      )}
    </section>
  );
}

export function OverviewPage({
  snapshot,
  onOpenPlate,
  onOpenSession,
  onOpenBattle,
  onOpenTank,
  onOpenGoals,
  onOpenTanks,
  onOpenSettings,
}: {
  snapshot: AppSnapshot;
  /** An ended session, with its plate and average. */
  onOpenPlate: (sessionId: string) => void;
  onOpenSession: (sessionId: string) => void;
  onOpenBattle: (battleId: string) => void;
  onOpenTank: (vehicleId: number) => void;
  onOpenGoals: () => void;
  onOpenTanks: () => void;
  onOpenSettings: () => void;
}) {
  const { language, tr } = useLanguage();
  const version = useDataVersion();
  const session = snapshot.activeSession ?? snapshot.recentSessions[0] ?? null;
  const { state, reload } = useAsync(
    async () => {
      const [recent, last] = await Promise.all([
        api.recentTotals(),
        session &&
          Promise.all([
            api.sessionSummary(session.id),
            api.damastSession(session.id).catch(() => null),
          ]).then(([summary, damast]): LastSession => ({ session, summary, damast })),
      ]);
      return { recent, last };
    },
    [session?.id],
    { keepData: true, refreshKey: version },
  );
  const data = state.status === "ready" ? state.data : null;
  useLiveTemperature(data ? damastHeat(data.last?.damast) : undefined, "screen");

  if (!data)
    return (
      <Screen>
        {state.status === "error" ? (
          <>
            <ScreenHead title={tr("navOverview")} />
            <ErrorNote code={state.code} onRetry={reload} />
          </>
        ) : (
          <HeadOutline title={tr("navOverview")} />
        )}
        {state.status === "loading" && (
          <div className="three" aria-hidden="true">
            {[0, 1, 2].map((index) => (
              <div key={index} className="fact">
                <span className="outline outline-column" />
              </div>
            ))}
          </div>
        )}
      </Screen>
    );

  const { recent, last } = data;
  const { current, previous } = recent;
  if (current.battles === 0)
    return (
      <Screen>
        <ScreenHead title={tr("navOverview")} />
        <ReadReplays text={tr("ovEmpty")} enabled={snapshot.sourceStatus.configured} />
      </Screen>
    );

  const xvmOn = snapshot.advancedStatus.xvmEnabled;
  const numbers: HeadNumber[] = [
    { value: formatPercent(current.winRate, language), label: tr("figureWins") },
    { value: formatNumber(current.averageAssist, language), label: tr("figureAssist") },
  ];
  if (xvmOn && current.wn8 !== null)
    numbers.push({ value: formatNumber(current.wn8, language), label: tr("ovWn8") });
  if (previous.battles >= MIN_PREVIOUS && current.averageDamage !== null && previous.averageDamage)
    numbers.push({
      value: signedPercent(Math.round((current.averageDamage / previous.averageDamage - 1) * 100)),
      label: tr("ovAgainstBefore", { count: previous.battles }),
    });
  return (
    <Screen>
      <ScreenHead
        title={tr(current.battles === 1 ? "ovLastBattle" : "ovLastBattles", {
          count: current.battles,
        })}
        facts={[
          current.firstBattleAt !== null &&
            tr("ovSince", { date: dateInWords(current.firstBattleAt, Date.now(), language) }),
          current.sessions > 0 && countOf(current.sessions, "sesja", language),
        ]}
        hero={{ value: formatNumber(current.averageDamage, language), label: tr("figureDamage") }}
        numbers={numbers}
        note={!xvmOn && <Wn8Off onOpenSettings={onOpenSettings} />}
      />
      {last && (
        <SessionPart
          last={last}
          onOpenPlate={onOpenPlate}
          onOpenSession={onOpenSession}
          onOpenBattle={onOpenBattle}
        />
      )}
      <div className="three">
        <GoalsColumn onOpen={onOpenGoals} />
        <TanksColumn recent={recent} onOpenTank={onOpenTank} />
        <GroupsColumn onOpenTank={onOpenTank} onOpenTanks={onOpenTanks} />
      </div>
    </Screen>
  );
}
