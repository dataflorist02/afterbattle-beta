/**
 * Session (spec 38, 2C): the average damage to read from another monitor while it runs, the
 * Damast plate once it has ended, its battles in a row and four facts. Numbers and short labels;
 * nothing here judges the player.
 */
import { useId, useState } from "react";
import type { ReactNode } from "react";
import { api } from "../api";
import { useDataVersion } from "../app/dataVersion";
import { BattleRow } from "../components/BattleRow";
import { FoundFolders, GameFolderActions, useGameFolder } from "../components/GameFolderActions";
import { Icon } from "../components/Icon";
import { ImportBar } from "../components/ImportBar";
import {
  CountedNumber,
  ErrorNote,
  Foot,
  HeadOutline,
  Screen,
  ScreenHead,
  ScreenState,
  Temperature,
  Wn8Off,
  type HeadNumber,
} from "../components/layout";
import { AttemptsConversionPanel } from "../components/session/AttemptsConversion";
import { BattlePaceSummaryPanel } from "../components/session/BattlePace";
import { sessionHours } from "../components/session/SessionFacts";
import { useTankLabel } from "../components/TankName";
import { Dialog } from "../components/ui";
import { SaveCard, SessionPlate } from "../features/damast/SessionDamast";
import { damastBestBattleId, damastHeat, damastStats } from "../features/damast/stats";
import { useLiveTemperature } from "../features/live/store";
import { MarkStrip } from "../features/marks/MarkStrip";
import { useAsync } from "../hooks/useAsync";
import { useLanguage } from "../i18n/language";
import type { UiKey } from "../i18n/ui";
import { capitalized, sessionDay } from "../lib/dates";
import type { Heat } from "../lib/ember";
import {
  formatDuration,
  formatNumber,
  formatPercent,
  formatTime,
  signedPercent,
} from "../lib/format";
import { prefersReducedMotion, useArrivals } from "../lib/motion";
import { signedPoints } from "../lib/moe";
import { randomBattles } from "../lib/plural";
import {
  largestTankDifference,
  MIN_BASELINE_BATTLES,
  MIN_SESSION_BATTLES,
  sessionDamageReference,
  type SessionDamageReference,
} from "../lib/sessionReference";
import type {
  AppSnapshot,
  AttemptsConversionReport,
  DamastSession,
  ImportProgressEvent,
  MoeOverview,
  MoeSessionChange,
  Session,
  SessionBaselineComparison,
  SessionSummary,
} from "../types";

type Translate = (key: UiKey, params?: Record<string, string | number>) => string;

/** The damage against the own average, or what the comparison still needs (spec 36 B6). */
function damageNote(
  reference: SessionDamageReference,
  analyzedBattles: number,
  tr: Translate,
): { value: string; label: string } {
  if (analyzedBattles < MIN_SESSION_BATTLES)
    return { value: tr("compareFromValue"), label: tr("compareFromLabel") };
  if (reference.state === "baseline_too_small" || reference.state === "no_data")
    return {
      value: tr("compareCountValue", {
        count: reference.baselineBattles,
        needed: MIN_BASELINE_BATTLES,
      }),
      label: tr("compareCountLabel"),
    };
  if (reference.state === "session_too_small" || reference.baseline === null)
    return {
      value: tr("compareCountValue", {
        count: reference.sessionBattles,
        needed: MIN_SESSION_BATTLES,
      }),
      label: tr("compareCountLabel"),
    };
  return {
    value: signedPercent(reference.change ?? 0),
    label:
      reference.sessionBattles < analyzedBattles
        ? tr("damageVsAveragePart", {
            compared: reference.sessionBattles,
            total: analyzedBattles,
          })
        : tr("damageVsAverage"),
  };
}

interface SessionData {
  id: string;
  summary: SessionSummary;
  comparison: SessionBaselineComparison | null;
  /** The plate's data: the session's temperature and best battle, and the plate at its end. */
  damast: DamastSession | null;
  attempts: AttemptsConversionReport | null;
  /** Marks of Excellence: of every tank while the session runs, its largest change once it ended. */
  marks: MoeOverview | null;
  mark: MoeSessionChange | null;
}

function useSessionFacts({ summary, comparison, attempts, mark }: SessionData): HeadNumber[] {
  const { language, tr } = useLanguage();
  const label = useTankLabel();
  const rate = (value: number | null | undefined) =>
    formatPercent(value === null || value === undefined ? null : value * 100, language);
  const tank = largestTankDifference(comparison);
  const lengths = summary.battles.flatMap(({ battle }) => battle.durationSeconds ?? []);
  const pace = summary.battlePace;
  return [
    { value: rate(attempts?.hitRate.value), label: tr("factHits") },
    { value: rate(attempts?.penetrationRate.value), label: tr("factPenetrations") },
    mark
      ? {
          value: signedPoints(mark.change, language),
          label: tr("markOf", { tank: label(mark.vehicleKey, mark.tankName).short }),
        }
      : tank
        ? {
            value: signedPercent(tank.percent),
            label: tr("factTankDamage", { tank: label(tank.vehicleKey, tank.tankName).short }),
          }
        : {
            value: formatDuration(
              lengths.length > 0
                ? lengths.reduce((sum, seconds) => sum + seconds, 0) / lengths.length
                : null,
            ),
            label: tr("factBattleLength"),
          },
    {
      value:
        pace.classifiedBattles > 0
          ? tr("figureOf", {
              value: pace.obviousSteamrolls + pace.borderlineSteamrolls,
              count: pace.classifiedBattles,
            })
          : "—",
      label: tr("factOneSided"),
    },
  ];
}

function headFacts(session: Session, heat: Heat | null, language: "pl" | "en", tr: Translate) {
  return [
    session.status === "active"
      ? tr("sessionSince", { time: formatTime(session.startedAt, language) })
      : sessionHours(session, language),
    randomBattles(session.analyzedBattleCount, language),
    heat && <Temperature heat={heat} />,
  ];
}

function SessionBody({
  title,
  session,
  data,
  snapshot,
  start,
  end,
  onOpenBattle,
  onOpenMark,
  onOpenSettings,
}: {
  title: string;
  session: Session;
  data: SessionData;
  snapshot: AppSnapshot;
  /** Starts a new session; null while one runs. */
  start: (() => void) | null;
  end: () => void;
  onOpenBattle: (battleId: string) => void;
  onOpenMark: (vehicleId: number) => void;
  onOpenSettings: () => void;
}) {
  const { language, tr } = useLanguage();
  const { summary, comparison, damast } = data;
  // Closed until asked for: the pace of the battles, the attempts and the conversion.
  const [more, setMore] = useState(false);
  const moreId = useId();
  const metrics = summary.metrics;
  const active = session.status === "active";
  const battles = summary.battles
    .map((view) => view.battle)
    .sort((a, b) => a.battleTime - b.battleTime || a.arenaId.localeCompare(b.arenaId))
    .map((battle) => ({ ...battle, battleId: battle.arenaId }));
  // Spec 29 §6: only battles that arrive while the screen is open move, never on entering it.
  const fresh = useArrivals(
    session.id,
    battles.map((battle) => battle.battleId),
    active,
  );
  const animate = fresh.length > 0 && !prefersReducedMotion();
  const facts = useSessionFacts(data);
  // One temperature and one best battle in the whole app: those of the Damast plate.
  const head = headFacts(session, damastHeat(damast), language, tr);
  const best = damastBestBattleId(damast);
  const lastTank = battles.at(-1)?.wgTankId;
  const mark = data.marks?.tanks.find((tank) => tank.vehicleId === lastTank);
  const startButton = (className: string) =>
    start && (
      <button type="button" className={className} onClick={start}>
        {tr("sessionStart")}
      </button>
    );
  const endButton = (
    <button type="button" className="cta" onClick={end}>
      {tr("sessionEnd")}
    </button>
  );
  if (metrics.analyzedBattles === 0)
    return (
      <>
        <ScreenHead title={title} facts={head} />
        <ScreenState
          text={tr("noBattlesInSession")}
          action={active ? endButton : startButton("cta")}
        />
      </>
    );

  const count = (value: number | null) => formatNumber(value, language);
  const counted = (value: number | null, text = count) => (
    <CountedNumber value={value} animate={animate} text={text} />
  );
  const xvmOn =
    snapshot.advancedStatus.xvmEnabled &&
    snapshot.wn8Presentation.expectedValues.availability === "available";
  const numbers: HeadNumber[] = [
    {
      key: "wins",
      value: counted(metrics.wins, (value) =>
        tr("figureOf", { value: count(value), count: metrics.outcomeSampleSize }),
      ),
      label: tr("figureWins"),
    },
    { key: "assist", value: counted(metrics.averageAssist), label: tr("figureAssist") },
  ];
  if (xvmOn && summary.wn8.value !== null)
    numbers.push({ key: "wn8", value: counted(summary.wn8.value), label: tr("sessionWn8") });
  numbers.push({
    key: "damage",
    ...damageNote(sessionDamageReference(comparison), metrics.analyzedBattles, tr),
  });

  const stats = !active && damast ? damastStats(damast) : null;
  const plated = stats !== null && stats.count > 0;
  // A battle the plate leaves out has no zone: then the row keeps its own columns.
  const zones =
    plated &&
    stats.plate.length === battles.length &&
    stats.plate.every((battle, index) => battle.battleId === battles[index].battleId);
  return (
    <>
      <ScreenHead
        title={title}
        facts={head}
        size={active ? "live" : "hero"}
        hero={{ value: counted(metrics.averageDamage), label: tr("figureDamage") }}
        numbers={numbers}
        note={!xvmOn && <Wn8Off onOpenSettings={onOpenSettings} />}
      />
      <section className={active ? "part-far" : "part"}>
        {plated && (
          <div className="session-plate">
            <SessionPlate stats={stats} />
          </div>
        )}
        <BattleRow
          battles={battles}
          best={best}
          zones={zones}
          large={active}
          fresh={fresh}
          onOpen={onOpenBattle}
        />
        {/* Another tank is another strip: its numbers do not count from the last one's. */}
        {mark && (
          <MarkStrip key={mark.vehicleId} tank={mark} animate={animate} onOpen={onOpenMark} />
        )}
      </section>
      <Foot
        facts={facts}
        actions={
          <>
            {plated && startButton("act")}
            <button
              type="button"
              className="act more"
              aria-expanded={more}
              aria-controls={more ? moreId : undefined}
              onClick={() => setMore(!more)}
            >
              {tr("moreNumbers")}
              <Icon name="chevron-down" />
            </button>
          </>
        }
      >
        {active ? (
          endButton
        ) : plated && damast ? (
          <SaveCard damast={damast} stats={stats} />
        ) : (
          startButton("cta")
        )}
      </Foot>
      {more && (
        <div id={moreId} className="more-body">
          <BattlePaceSummaryPanel summary={summary.battlePace} language={language} />
          <AttemptsConversionPanel language={language} sessionId={session.id} />
        </div>
      )}
    </>
  );
}

/**
 * The first start without a game folder (hotfix 1.0.0-beta.3): choose it right here, by
 * detection or by hand, instead of an empty screen.
 */
function FirstRun({ onChanged }: { onChanged: () => void }) {
  const { tr } = useLanguage();
  const [error, setError] = useState<string | undefined | null>(null);
  const choice = useGameFolder((action) => {
    setError(null);
    action().then(onChanged, (failure: { code?: string }) => setError(failure?.code));
  });
  return (
    <Screen>
      <ScreenHead title={tr("firstRunTitle")} />
      {error !== null && <ErrorNote code={error} />}
      <ScreenState
        text={tr("firstRunText")}
        action={
          <>
            <GameFolderActions choice={choice} manualLabel={tr("firstRunPick")} />
            <FoundFolders choice={choice} />
          </>
        }
      />
    </Screen>
  );
}

export function SessionPage({
  snapshot,
  sessionId,
  progress,
  enter = true,
  onChanged,
  onOpenBattle,
  onOpenMark,
  onOpenSettings,
}: {
  snapshot: AppSnapshot;
  sessionId: string | null;
  progress: ImportProgressEvent | null;
  /** False when the screen is returned to from Battle: it stands without the entry motion. */
  enter?: boolean;
  onChanged: () => void;
  onOpenBattle: (battleId: string, sessionId: string) => void;
  onOpenMark: (vehicleId: number) => void;
  onOpenSettings: () => void;
}) {
  const { language, tr } = useLanguage();
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [actionError, setActionError] = useState<string | undefined | null>(null);
  const listed = sessionId
    ? (snapshot.recentSessions.find((item) => item.id === sessionId) ?? null)
    : null;
  // Spec 34 §3: a session older than the recent ones (opened from its Damast plate in History)
  // comes with its own summary; it has ended, as only the newest session can run.
  const older = sessionId !== null && listed === null;
  const known = listed ?? snapshot.activeSession ?? snapshot.recentSessions[0] ?? null;
  const id = older ? sessionId : (known?.id ?? null);
  const running = !older && known?.status === "active";
  const version = useDataVersion();
  const loaded = useAsync(
    async (): Promise<SessionData | null> => {
      if (!id) return null;
      const [summary, comparison, damast, attempts, marks, mark] = await Promise.all([
        api.sessionSummary(id),
        api.sessionBaselineComparison(id).catch(() => null),
        api.damastSession(id).catch(() => null),
        api.attemptsConversionSession(id).catch(() => null),
        running ? api.moe().catch(() => null) : null,
        running ? null : api.moeSession(id).catch(() => null),
      ]);
      return { id, summary, comparison, damast, attempts, marks, mark };
    },
    [id, running],
    { refreshKey: version },
  );
  const data = loaded.state.status === "ready" ? loaded.state.data : null;
  const session = older ? (data?.summary.session ?? null) : known;
  const active = session?.status === "active";
  // Without a session the background is still; while the numbers load it stays as it was.
  useLiveTemperature(
    data ? damastHeat(data.damast) : id === null ? null : undefined,
    active ? "running" : "ended",
  );

  if (!snapshot.configured) return <FirstRun onChanged={onChanged} />;

  const act = (run: () => Promise<unknown>) => {
    setActionError(null);
    run().then(onChanged, (error: { code?: string }) => setActionError(error?.code));
  };
  const start = () => act(() => api.startSession());
  const title = session
    ? capitalized(sessionDay(session.startedAt, Date.now(), language))
    : tr("sessionToday");
  let body: ReactNode;
  if (id === null)
    body = (
      <>
        <ScreenHead title={title} />
        <ScreenState
          text={tr("noSessionYet")}
          action={
            <button type="button" className="cta" onClick={start}>
              {tr("sessionStart")}
            </button>
          }
        />
      </>
    );
  else if (loaded.state.status === "error")
    body = (
      <>
        <ScreenHead title={title} />
        <ErrorNote code={loaded.state.code} onRetry={() => loaded.reload()} />
      </>
    );
  else if (!data || !session) body = <HeadOutline title={title} size={active ? "live" : "hero"} />;
  else
    body = (
      <SessionBody
        title={title}
        session={session}
        data={data}
        snapshot={snapshot}
        start={snapshot.activeSession ? null : start}
        end={() => setConfirmEnd(true)}
        onOpenBattle={(battleId) => onOpenBattle(battleId, session.id)}
        onOpenMark={onOpenMark}
        onOpenSettings={onOpenSettings}
      />
    );
  return (
    <>
      <Screen enter={enter}>
        {progress && <ImportBar progress={progress} />}
        {actionError !== null && <ErrorNote code={actionError} />}
        {body}
      </Screen>
      {confirmEnd && (
        <Dialog title={tr("sessionEnd")} onClose={() => setConfirmEnd(false)}>
          <p className="muted">{tr("sessionEndConfirm")}</p>
          <div className="actions">
            <button type="button" className="button" onClick={() => setConfirmEnd(false)}>
              {tr("cancel")}
            </button>
            <button
              type="button"
              className="button button-primary"
              onClick={() => {
                setConfirmEnd(false);
                act(() => api.endSession());
              }}
            >
              {tr("sessionEnd")}
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}
