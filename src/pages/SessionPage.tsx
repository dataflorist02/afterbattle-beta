import { useState } from "react";
import type { ReactNode } from "react";
import { api } from "../api";
import { BattleTable } from "../components/BattleTable";
import { GameFolderActions } from "../components/GameFolderActions";
import { AttemptsConversionPanel } from "../components/session/AttemptsConversion";
import { BattlePaceSummaryPanel } from "../components/session/BattlePace";
import { ImportBar } from "../components/ImportBar";
import { SessionFacts } from "../components/session/SessionFacts";
import {
  BattleStrip,
  Figure,
  SessionHero,
  SessionMoments,
  type CardNote,
} from "../components/session/SessionStory";
import { useTankLabel } from "../components/TankName";
import { SessionDamast } from "../features/damast/SessionDamast";
import { damastBestBattleId, damastHeat, damastStats } from "../features/damast/stats";
import { Async, Dialog, Empty, ErrorState, Facts } from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { useDataVersion } from "../app/dataVersion";
import { useLanguage } from "../i18n/language";
import type { UiKey } from "../i18n/ui";
import type { Address } from "../lib/recap/address";
import { formatNumber } from "../lib/format";
import { prefersReducedMotion, reservedChars, useArrivals, useCountedNumber } from "../lib/motion";
import {
  MIN_BASELINE_BATTLES,
  MIN_SESSION_BATTLES,
  sessionDamageReference,
  sessionInsightLines,
  type InsightFallback,
  type SessionDamageReference,
} from "../lib/sessionReference";
import type {
  AppSnapshot,
  Battle,
  BattleRef,
  DamastSession,
  ImportProgressEvent,
  Session,
  SessionBaselineComparison,
  SessionInsight,
  SessionMoment,
  SessionStory,
  SessionSummary,
} from "../types";
import { capitalized, sessionDay } from "../lib/dates";

const signalKeys: Record<string, UiKey> = {
  damage: "signalDamage",
  survival: "signalSurvival",
  assist: "signalAssist",
  wn8: "signalWn8",
};

type Translate = (key: UiKey, params?: Record<string, string | number>) => string;

/** A signed whole number with a real minus: "+31", "−53". */
function signed(size: number, negative: boolean): string {
  return `${negative ? "−" : "+"}${size}`;
}

/**
 * One thing that stands out on a tank (spec 36 B6): a number and a short label, the tank next
 * to it. Survival moves in percentage points, the others in percent.
 */
export function signalParts(signal: SessionInsight, tr: Translate) {
  const size = Math.round(Math.abs(signal.deltaValue));
  const number = signed(size, signal.direction === "negative");
  return {
    value: signal.metric === "survival" ? tr("signalPoints", { points: number }) : `${number}%`,
    label: tr(signalKeys[signal.metric] ?? signalKeys.damage),
  };
}

const fallbackKeys: Record<InsightFallback, UiKey> = {
  close_to_average: "noHighlights",
  damage_close_tanks_too_few: "insightsCloseTanksTooFew",
  session_too_small: "insightsSessionTooSmall",
  baseline_too_small: "insightsBaselineTooSmall",
  no_data: "insightsNoData",
};

function Highlights({ comparison }: { comparison: SessionBaselineComparison | null }) {
  const { tr } = useLanguage();
  const label = useTankLabel();
  const { lines, fallback } = sessionInsightLines(comparison);
  // Spec 36 B6: the session's own damage against the average is the note on the card of
  // numbers; here it would repeat that number, so only the tanks' lines are listed.
  const tanks = lines.filter((line) => line.kind === "tank");
  if (fallback === null && tanks.length === 0) return null;
  return (
    <section className="section" aria-labelledby="signals-h">
      <h2 id="signals-h" className="section-title">
        {tr("highlights")}
      </h2>
      {fallback !== null ? (
        <p className="muted">{tr(fallbackKeys[fallback])}</p>
      ) : (
        <div className="insight-list">
          {tanks.map((line) => {
            const parts = signalParts(line.signal, tr);
            return (
              <Facts key={line.key} className="card signal">
                <span className="num signal-value">{parts.value}</span>
                <span className="signal-label">{parts.label}</span>
                <span className="signal-tank">{label(line.vehicleKey, line.tankName).short}</span>
              </Facts>
            );
          })}
        </div>
      )}
    </section>
  );
}

// The session's summary card (spec 30 §8) is not shown since rc.5 (author, 2026-12-03): its
// sentences broke the rule of spec 36 B6. The templates stay in src/lib/recap.

/**
 * The line under the card's numbers (spec 36 B6): the damage against the own average as a
 * number and a short label, or what the comparison still needs. The same reference as the
 * insights (E5-ui §4).
 */
export function damageNote(
  reference: SessionDamageReference,
  analyzedBattles: number,
  tr: Translate,
): CardNote {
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
  const change = reference.change ?? 0;
  const sign = change > 0 ? "+" : change < 0 ? "\u2212" : "";
  return {
    value: `${sign}${Math.abs(change)}%`,
    label:
      reference.sessionBattles < analyzedBattles
        ? tr("damageVsAveragePart", {
            compared: reference.sessionBattles,
            total: analyzedBattles,
          })
        : tr("damageVsAverage"),
  };
}

function SessionBody({
  session,
  summary,
  comparison,
  story,
  damast,
  snapshot,
  action,
  onOpenBattle,
  onOpenHistory,
  onOpenHistorySessions,
  onOpenSettings,
}: {
  session: Session;
  summary: SessionSummary;
  comparison: SessionBaselineComparison | null;
  story: SessionStory | null;
  /** The plate's data: the session's temperature, and the plate once it has ended. */
  damast: DamastSession | null;
  snapshot: AppSnapshot;
  action: ReactNode;
  onOpenBattle: (battleId: string) => void;
  onOpenHistory: () => void;
  onOpenHistorySessions: () => void;
  onOpenSettings: () => void;
}) {
  const { language, tr } = useLanguage();
  const metrics = summary.metrics;
  const battles = [...summary.battles]
    .map((view) => view.battle)
    .sort((a, b) => a.battleTime - b.battleTime || a.arenaId.localeCompare(b.arenaId));
  const active = session.status === "active";
  // Spec 29 §6: only battles that arrive while the screen is open move, never on entering it.
  const fresh = useArrivals(
    session.id,
    battles.map((battle) => battle.arenaId),
    active,
  );
  const animate = fresh.length > 0 && !prefersReducedMotion();
  const xvmOn =
    snapshot.advancedStatus.xvmEnabled &&
    snapshot.wn8Presentation.expectedValues.availability === "available";
  // Spec 35 §4d: "Dzisiejsza sesja", "Wczorajsza sesja", "Sesja z 17 listopada".
  const title = capitalized(sessionDay(session.startedAt, Date.now(), language));
  // One session temperature in the app: the Damast one (mean r − 1, spec 34 §2); none below
  // three battles (spec 36 B5).
  const heat = damastHeat(damast);
  const facts = <SessionFacts id="recap-target-battles" session={session} heat={heat} />;
  // Spec 36 B8: the session's action stands under the plate, not on it.
  const actions = <div className="session-actions">{action}</div>;
  if (metrics.analyzedBattles === 0)
    return (
      <>
        <SessionHero title={title} facts={facts} figures={null} />
        {actions}
        <Empty text={tr("noBattlesInSession")} />
      </>
    );
  const reference = sessionDamageReference(comparison);
  // The battle the summary's "najwięcej obrażeń" sentence names (spec 30, chosen by damage).
  const mostDamage = story?.bestBattle ?? null;
  // Spec 34 §3: an ended session gets its Damast plate; its spark is then the one hot spot.
  const plated = !active && damast !== null && damastStats(damast).count > 0;
  // Author's decision after E14: the best battle is the highest r everywhere — the strip's mark,
  // the moment and (on an ended session) the spark under the plate.
  const bestBattleId = damastBestBattleId(damast);
  const best = battles.find((battle) => battle.arenaId === bestBattleId) ?? null;
  const moments = (story?.moments ?? []).flatMap((moment): SessionMoment[] => {
    if (moment.kind !== "best_battle") return [moment];
    return best ? [{ ...moment, battle: battleRef(best) }] : [];
  });
  return (
    <>
      <SessionHero
        title={title}
        facts={facts}
        note={damageNote(reference, metrics.analyzedBattles, tr)}
        noteId="recap-target-damage"
        heat={heat}
        figures={
          <>
            <CountedFigure
              main
              value={metrics.averageDamage}
              animate={animate}
              text={(value) => formatNumber(value, language)}
              label={tr("figureDamage")}
            />
            <CountedFigure
              id="recap-target-wins"
              value={metrics.wins}
              animate={animate}
              text={(value) =>
                tr("figureOf", {
                  value: formatNumber(value, language),
                  count: metrics.outcomeSampleSize,
                })
              }
              label={tr("figureWins")}
            />
            <CountedFigure
              value={metrics.averageAssist}
              animate={animate}
              text={(value) => formatNumber(value, language)}
              label={tr("figureAssist")}
            />
            {xvmOn && summary.wn8.value !== null && (
              <CountedFigure
                id="recap-target-wn8"
                value={summary.wn8.value}
                animate={animate}
                text={(value) => formatNumber(value, language)}
                label={tr("sessionWn8")}
              />
            )}
          </>
        }
      />
      {actions}
      {/* Spec 36 B6, B7: a state and its one action, not a sentence with a link. */}
      {!xvmOn && (
        <p className="wn8-off">
          <span>{tr("wn8Off")}</span>
          <button type="button" className="button" onClick={onOpenSettings}>
            {tr("wn8OffAction")}
          </button>
        </p>
      )}
      {plated && damast && (
        <SessionDamast
          damast={damast}
          onOpenHistory={onOpenHistorySessions}
          mapOf={(battleId) =>
            battles.find((battle) => battle.arenaId === battleId)?.mapName ?? null
          }
        />
      )}
      <BattleStrip
        battles={battles}
        bestBattleId={bestBattleId}
        referenceBattleId={mostDamage?.battleId ?? null}
        newBattleIds={fresh}
        onOpenBattle={onOpenBattle}
        hot={!plated}
      />
      <SessionMoments moments={moments} onOpenBattle={onOpenBattle} />
      <div className="session-layout">
        <div className="session-main">
          <Highlights comparison={comparison} />
        </div>
        <div className="session-side">
          <BattleTable
            title={tr("battlesInSession")}
            rows={[...battles].reverse()}
            limit={10}
            totalLabel={tr("allBattles", { count: session.battleCount })}
            onOpenAll={onOpenHistory}
            onOpenBattle={onOpenBattle}
          />
        </div>
      </div>
      <div className="session-extra">
        <BattlePaceSummaryPanel summary={summary.battlePace} language={language} />
        <AttemptsConversionPanel language={language} sessionId={session.id} />
      </div>
    </>
  );
}

/** A battle of the session as the moments show it. */
function battleRef(battle: Battle): BattleRef {
  return {
    battleId: battle.arenaId,
    damage: battle.damage ?? 0,
    mapKey: battle.mapKey,
    mapName: battle.mapName,
    vehicleKey: battle.vehicleKey,
    tankName: battle.tankName,
  };
}

/**
 * A summary number (spec 29 §6): counts from the old to the new value when a battle arrived,
 * with the direction color as a fading overlay; the width is kept for the longer text.
 */
function CountedFigure({
  value,
  animate,
  text,
  label,
  main = false,
  id,
}: {
  value: number | null;
  animate: boolean;
  text: (value: number | null) => string;
  label: string;
  main?: boolean;
  id?: string;
}) {
  const counted = useCountedNumber(value, animate);
  return (
    <Figure
      id={id}
      main={main}
      value={text(counted.shown)}
      label={label}
      delta={counted.direction ? { direction: counted.direction, key: counted.key } : null}
      reserve={counted.direction ? reservedChars([text(counted.from), text(value)]) : undefined}
    />
  );
}

/**
 * The first start without a game folder (hotfix 1.0.0-beta.3): choose it right here, by
 * detection or by hand, instead of an empty screen.
 */
/**
 * The address question of the first run (decision 2026-11-16): he, she or no form, saved to
 * the same setting as in Settings; the texts stay neutral until it is answered.
 */
function AddressQuestion() {
  const { language, address, addressChosen, setAddress, tr } = useLanguage();
  if (language !== "pl") return null;
  const choices: [Address, UiKey][] = [
    ["masculine", "firstRunAddressHe"],
    ["feminine", "firstRunAddressShe"],
    ["neutral", "firstRunAddressNone"],
  ];
  return (
    <div className="card state" role="group" aria-labelledby="first-run-address">
      <p id="first-run-address">{tr("firstRunAddress")}</p>
      <div className="actions" style={{ justifyContent: "flex-start" }}>
        {choices.map(([value, label]) => {
          const pressed = addressChosen && address === value;
          return (
            <button
              key={value}
              type="button"
              className="button"
              aria-pressed={pressed}
              onClick={() => setAddress(value)}
            >
              {tr(label)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function FirstRun({ onChanged }: { onChanged: () => void }) {
  const { tr } = useLanguage();
  const [error, setError] = useState<string | undefined | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const run = (action: () => Promise<unknown>, done?: string) => {
    setError(null);
    setNotice(null);
    action().then(
      () => {
        if (done) setNotice(done);
        onChanged();
      },
      (failure: { code?: string }) => setError(failure?.code),
    );
  };
  return (
    <>
      <header className="page-header">
        <h1 className="page-title">{tr("firstRunTitle")}</h1>
      </header>
      {error !== null && <ErrorState code={error} />}
      {notice && (
        <p className="muted" role="status">
          {notice}
        </p>
      )}
      <div className="card state">
        <p className="muted">{tr("firstRunText")}</p>
        <p className="muted">{tr("firstRunHint")}</p>
        <GameFolderActions run={run} manualLabel={tr("firstRunPick")} />
      </div>
      <AddressQuestion />
    </>
  );
}

export function SessionPage({
  snapshot,
  sessionId,
  progress,
  onChanged,
  onOpenBattle,
  onOpenHistory,
  onOpenHistorySessions = onOpenHistory,
  onOpenSettings,
}: {
  snapshot: AppSnapshot;
  sessionId: string | null;
  endedSessionId: string | null;
  progress: ImportProgressEvent | null;
  onChanged: () => void;
  onOpenBattle: (battleId: string, sessionId: string) => void;
  onOpenHistory: () => void;
  onOpenHistorySessions?: () => void;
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
  const ended = older || (known !== null && known.status !== "active");
  const version = useDataVersion();
  const data = useAsync(
    async () => {
      if (!id) return null;
      const [summary, comparison, story, damast] = await Promise.all([
        api.sessionSummary(id),
        api.sessionBaselineComparison(id).catch(() => null),
        api.sessionStory(id).catch(() => null),
        // The session's temperature (spec 34 §2); the plate itself only once it has ended.
        Promise.resolve()
          .then(() => api.damastSession(id))
          .catch(() => null),
      ]);
      return { summary, comparison, story, damast };
    },
    [id, ended],
    { refreshKey: version },
  );

  if (!snapshot.configured) return <FirstRun onChanged={onChanged} />;

  const session = older
    ? data.state.status === "ready"
      ? (data.state.data?.summary.session ?? null)
      : null
    : known;

  const act = (run: () => Promise<unknown>) => {
    setActionError(null);
    run().then(onChanged, (error: { code?: string }) => setActionError(error?.code));
  };
  const active = session?.status === "active";
  const action = active ? (
    <button type="button" className="button" onClick={() => setConfirmEnd(true)}>
      {tr("sessionEnd")}
    </button>
  ) : (
    <button type="button" className="button" onClick={() => act(() => api.startSession())}>
      {tr("sessionStart")}
    </button>
  );
  // Before the numbers are in (or without any session): the title, the same facts as on the
  // card and the action.
  const plainHeader = (
    <header className="page-header">
      <div className="section">
        <h1 className="page-title">
          {session
            ? capitalized(sessionDay(session.startedAt, Date.now(), language))
            : tr("sessionToday")}
        </h1>
        {session && <SessionFacts session={session} heat={null} />}
      </div>
      {action}
    </header>
  );
  return (
    <>
      {progress && <ImportBar progress={progress} />}
      {actionError !== null && <ErrorState code={actionError} />}
      {!session && !older ? (
        <>
          {plainHeader}
          <Empty text={tr("noSessionYet")} />
        </>
      ) : data.state.status !== "ready" || !data.state.data || !session ? (
        <>
          {plainHeader}
          <Async state={data.state} onRetry={data.reload}>
            {() => null}
          </Async>
        </>
      ) : (
        <SessionBody
          session={session}
          summary={data.state.data.summary}
          comparison={data.state.data.comparison}
          story={data.state.data.story}
          damast={data.state.data.damast}
          snapshot={snapshot}
          action={action}
          onOpenBattle={(battleId) => onOpenBattle(battleId, session.id)}
          onOpenHistory={onOpenHistory}
          onOpenHistorySessions={onOpenHistorySessions}
          onOpenSettings={onOpenSettings}
        />
      )}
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
