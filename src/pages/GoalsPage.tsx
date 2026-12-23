/**
 * Goals (spec 38, stage 3): how many goals of the week are met, the week against the four
 * before, every goal as a bar of steel with its target, and the challenge on 5 battles. The
 * rules come from Rust (`get_weekly_report`, spec 25 §5.4); win rate is never a goal (D12).
 */
import { useState } from "react";
import { api } from "../api";
import { useDataVersion } from "../app/dataVersion";
import { EmberFlash } from "../components/Ember";
import {
  ErrorNote,
  ScreenState,
  HeadOutline,
  Screen,
  ScreenHead,
  Temperature,
  type HeadNumber,
} from "../components/layout";
import { useTankLabel } from "../components/TankName";
import { Dialog } from "../components/ui";
import { SteelCut } from "../features/damast/SteelCut";
import type { PlateBattle } from "../features/damast/stats";
import { useLiveTemperature } from "../features/live/store";
import { useAsync } from "../hooks/useAsync";
import { useLanguage } from "../i18n/language";
import type { UiKey } from "../i18n/ui";
import { heatAgainst } from "../lib/ember";
import { formatNumber, formatPercent, signedPercent } from "../lib/format";
import { prefersReducedMotion } from "../lib/motion";
import { countOf } from "../lib/plural";
import { closestGoal, goalRatio, goalTitle, goalValue, weekRange } from "../lib/weekGoals";
import type {
  AppSnapshot,
  ChallengePresentation,
  ChallengeSuggestion,
  ChallengeSuggestionResponse,
  ChallengeType,
  WeeklyGoal,
  WeeklyIndicator,
  WeeklyReport,
} from "../types";

const NONE: ReadonlySet<string> = new Set();
/** The target stands at 100 of 112 parts of the bar, so a goal passed by up to 12% still shows. */
const BAR_SCALE = 112;
/** The widest page (layout.css), drawn once; the bar cuts it. */
const BAR = { width: 1744, height: 30 };
const SLAB = { width: 340, height: 64 };

/** Steel as usual, without a tint: the bars show the week, not one session. */
const STEEL: readonly PlateBattle[] = Array.from({ length: 8 }, (_, index) => ({
  battleId: String(index),
  r: 1,
  damageRatio: 1,
  tier: 8,
  win: index % 2 === 0,
  damage: 300 + index,
  wn8: null,
}));

/**
 * Weekly goals completed while the screen is open (spec 33 §3): none on entering it, then the
 * kinds that turned "achieved" since the last report; kept until the report changes again.
 */
export function useCompletions(goals: readonly WeeklyGoal[] | null): ReadonlySet<string> {
  const signature =
    goals === null ? null : goals.map((goal) => `${goal.kind}:${goal.state}`).join();
  const [state, setState] = useState<{
    signature: string | null;
    states: Map<string, string> | null;
    done: ReadonlySet<string>;
  }>({ signature: null, states: null, done: NONE });
  if (goals === null || state.signature === signature) return state.done;
  const states = new Map(goals.map((goal) => [goal.kind, goal.state]));
  const done = new Set(
    state.states === null
      ? []
      : goals
          .filter(
            (goal) => goal.state === "achieved" && state.states?.get(goal.kind) !== "achieved",
          )
          .map((goal) => goal.kind),
  );
  setState({ signature, states, done });
  return done;
}

const share = (value: number) => `${Math.round(Math.min(100, value) * 10) / 10}%`;

function GoalBar({
  goal,
  hot,
  completed,
}: {
  goal: WeeklyGoal;
  /** The closest goal that is not met: the one hot spot of the screen. */
  hot: boolean;
  /** Met while the screen is open: one flash. */
  completed: boolean;
}) {
  const { language, tr } = useLanguage();
  const label = useTankLabel();
  const ratio = goalRatio(goal);
  const achieved = goal.state === "achieved";
  const need = goal.kind === "tank_damage_assist" ? "weeklyStateTooFewTank" : "weeklyStateTooFew";
  return (
    <div className="goal" data-goal={goal.kind} data-hot={hot || undefined}>
      <div className="goal-line-text">
        <h2 className="lead">
          {goalTitle(goal, label(goal.vehicleKey, goal.tankName).short, language, tr)}
        </h2>
        <span className="goal-numbers">
          <span className={hot ? "big big-44 glow" : "big big-44"}>
            {goalValue(goal, goal.current, language)}
          </span>
          <span className="label goal-of">
            {achieved
              ? tr("goalReached")
              : goal.state === "too_few"
                ? tr(need, { battles: goal.battles })
                : tr("goalOf", { target: goalValue(goal, goal.target, language) })}
          </span>
        </span>
      </div>
      <div
        className="ingot"
        role="img"
        aria-label={
          achieved
            ? tr("weeklyTrackDone")
            : tr("weeklyTrackShare", { share: Math.round(Math.min(1, ratio) * 100) })
        }
      >
        <div className="ingot-steel" style={{ width: share((ratio * 10_000) / BAR_SCALE) }}>
          <SteelCut plate={STEEL} {...BAR} />
          {completed && <EmberFlash />}
        </div>
        <span className="ingot-target" style={{ left: share(10_000 / BAR_SCALE) }} />
      </div>
    </div>
  );
}

const titleKeys: Record<ChallengeType, UiKey> = {
  damage_consistency: "goalDamage",
  effective_survival: "goalSurvival",
  spotting_assist_consistency: "goalSpotting",
  stun_assist_consistency: "goalStun",
};

/** Challenges keep the stored vehicle name; the window shows the game's short name for it. */
function useChallengeText() {
  const { language, tr } = useLanguage();
  const label = useTankLabel();
  const format = (value: number | null) => formatNumber(value, language);
  return (challenge: ChallengePresentation | ChallengeSuggestion) =>
    tr(titleKeys[challenge.challengeType], {
      tank: label(challenge.vehicleName.toLowerCase().replace(":", "-"), challenge.vehicleName)
        .short,
      threshold: format(challenge.thresholdValue),
      floor: format(challenge.contributionFloor),
      required: challenge.requiredSuccesses,
      target: challenge.targetBattles,
    });
}

function ChallengeSlabs({ challenge }: { challenge: ChallengePresentation }) {
  const { language, tr } = useLanguage();
  const battles = [...challenge.battles].sort((a, b) => a.ordinal - b.ordinal);
  return (
    <ol className="slabs">
      {Array.from({ length: challenge.targetBattles }, (_, index) => {
        const battle = battles[index];
        const steel: PlateBattle | null = battle?.success
          ? { ...STEEL[0], damage: battle.damage ?? battle.metricValue }
          : null;
        return (
          <li
            key={index}
            className="slab"
            data-result={battle ? (battle.success ? "passed" : "failed") : undefined}
          >
            <span className="slab-plate" aria-hidden="true">
              {steel && <SteelCut plate={[steel]} {...SLAB} />}
            </span>
            {battle ? (
              <span className="slab-text">
                {battle.damage !== null && (
                  <span className="big big-30">{formatNumber(battle.damage, language)}</span>
                )}{" "}
                <span className="label-13 quiet">
                  {battle.mapName && `${battle.mapName}, `}
                  {tr(battle.success ? "challengePassed" : "challengeFailed")}
                </span>
              </span>
            ) : (
              challenge.status === "active" &&
              index === battles.length && (
                <span className="slab-text label-13 quiet">{tr("challengeNext")}</span>
              )
            )}
          </li>
        );
      })}
    </ol>
  );
}

function Challenge({
  challenge,
  onNew,
  onChanged,
}: {
  challenge: ChallengePresentation;
  onNew: () => void;
  onChanged: () => void;
}) {
  const { tr } = useLanguage();
  const text = useChallengeText();
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<string | undefined | null>(null);
  const active = challenge.status === "active";
  return (
    <>
      <div className="challenge-head">
        <span className="big big-44">
          {tr("figureOf", {
            value: challenge.successfulBattles,
            count: challenge.requiredSuccesses,
          })}
        </span>
        <h2 className="label">{text(challenge)}</h2>
        {!active && (
          <span className="quiet">
            {tr(challenge.status === "completed" ? "challengeDone" : "challengeMissed")}
          </span>
        )}
        <button type="button" className="act" onClick={active ? () => setConfirm(true) : onNew}>
          {tr(active ? "challengeDrop" : "challengeNew")}
        </button>
      </div>
      {error !== null && <ErrorNote code={error} />}
      <ChallengeSlabs challenge={challenge} />
      {confirm && (
        <Dialog title={tr("challengeDrop")} onClose={() => setConfirm(false)}>
          <p className="muted">{tr("goalsAbandonConfirm")}</p>
          <div className="actions">
            <button type="button" className="button" onClick={() => setConfirm(false)}>
              {tr("cancel")}
            </button>
            <button
              type="button"
              className="button button-primary"
              onClick={() => {
                setConfirm(false);
                api
                  .abandonActiveChallenge()
                  .then(onChanged, (failure: { code?: string }) => setError(failure?.code));
              }}
            >
              {tr("challengeDrop")}
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}

function Suggestions({
  sessionId,
  suggestions,
  onChanged,
}: {
  sessionId: string;
  suggestions: readonly ChallengeSuggestion[];
  onChanged: () => void;
}) {
  const { language, tr } = useLanguage();
  const text = useChallengeText();
  const [error, setError] = useState<string | undefined | null>(null);
  return (
    <>
      <h2 className="lead">{tr("challengeChoose")}</h2>
      {error !== null && <ErrorNote code={error} />}
      {suggestions.map((suggestion) => (
        <button
          key={suggestion.suggestionId}
          type="button"
          className="row-link"
          onClick={() =>
            api
              .startVehicleChallenge(sessionId, suggestion.suggestionId)
              .then(onChanged, (failure: { code?: string }) => setError(failure?.code))
          }
        >
          <span>{text(suggestion)}</span>{" "}
          <span className="label-13 quiet">
            {tr("tankFigure", {
              value:
                suggestion.challengeType === "effective_survival"
                  ? formatPercent(suggestion.frozenBaselineValue, language)
                  : formatNumber(suggestion.frozenBaselineValue, language),
            })}
          </span>
        </button>
      ))}
    </>
  );
}

const metricKeys: Record<WeeklyIndicator["metric"], UiKey> = {
  damage_assist: "goalsMetricDamage",
  survival: "goalsMetricSurvival",
  xp: "goalsMetricXp",
};

/** The mean of the weeks before that had enough battles; both are percent of the own average. */
function before(indicator: WeeklyIndicator | undefined): number | null {
  const known = (indicator?.previous ?? []).filter((value): value is number => value !== null);
  return known.length === 0 ? null : known.reduce((sum, value) => sum + value, 0) / known.length;
}

const weekHeat = (report: WeeklyReport) => {
  const damage = report.indicators.find((indicator) => indicator.metric === "damage_assist");
  return heatAgainst(damage?.current, before(damage));
};

/** Suggestions for the last ended session, or the code of what went wrong with them. */
type Offers = ChallengeSuggestionResponse | { failed: string | undefined } | null;

export function GoalsPage({
  snapshot,
  onChanged,
}: {
  snapshot: AppSnapshot;
  onChanged: () => void;
}) {
  const { language, tr } = useLanguage();
  const version = useDataVersion();
  const active = snapshot.activeChallenge;
  const sessionId =
    snapshot.recentSessions.find((session) => session.status !== "active")?.id ?? null;
  const { state, reload } = useAsync(
    async () => {
      const [report, offers] = await Promise.all([
        api.weeklyReport(),
        active || !sessionId
          ? null
          : api
              .challengeSuggestions(sessionId)
              .catch((failure: { code?: string }): Offers => ({ failed: failure?.code })),
      ]);
      return { report, offers: offers as Offers };
    },
    [sessionId, active?.id],
    { keepData: true, refreshKey: version },
  );
  const data = state.status === "ready" ? state.data : null;
  const goals = data?.report.goals ?? null;
  const justCompleted = useCompletions(goals);
  const completed = prefersReducedMotion() ? NONE : justCompleted;
  /** The finished challenge the player asked to replace. */
  const [replaced, setReplaced] = useState<string | null>(null);
  const heat = data ? weekHeat(data.report) : undefined;
  useLiveTemperature(heat, "screen");

  if (!data || !goals)
    return (
      <Screen>
        {state.status === "error" ? (
          <>
            <ScreenHead title={tr("weeklyTitle")} />
            <ErrorNote code={state.code} onRetry={reload} />
          </>
        ) : (
          <>
            <HeadOutline title={tr("weeklyTitle")} />
            <div className="goals" aria-hidden="true">
              {[0, 1, 2].map((index) => (
                <span key={index} className="outline outline-goal" />
              ))}
            </div>
          </>
        )}
      </Screen>
    );

  const { report, offers } = data;
  const last = snapshot.latestFinishedChallenge;
  const finished =
    last &&
    last.status !== "abandoned" &&
    last.id !== replaced &&
    (last.finishedAt ?? 0) >= report.weekStart
      ? last
      : null;
  const numbers: HeadNumber[] = report.indicators.flatMap((indicator) => {
    const average = before(indicator);
    return indicator.current === null || !average
      ? []
      : [
          {
            key: indicator.metric,
            value: signedPercent(Math.round((indicator.current / average - 1) * 100)),
            label: tr(metricKeys[indicator.metric]),
          },
        ];
  });
  const compared = numbers.length > 0;
  if (report.winRate !== null)
    numbers.push({
      key: "wins",
      value: formatPercent(report.winRate, language),
      label: tr("figureWins"),
    });
  const hot = closestGoal(goals);
  const challenge = active ?? finished;
  // Neither goals nor a challenge yet: the screen says one thing, not two.
  const offered = offers !== null && ("failed" in offers || offers.suggestions.length > 0);
  if (goals.length === 0 && !challenge && !offered)
    return (
      <Screen>
        <ScreenHead title={tr("weeklyTitle")} />
        <ScreenState text={tr("weeklyNoGoals")} />
      </Screen>
    );
  return (
    <Screen>
      <ScreenHead
        title={tr("weeklyTitle")}
        facts={[
          weekRange(report.weekStart, report.weekEnd, language),
          countOf(report.battles, "bitwa", language),
          heat && <Temperature heat={heat} />,
        ]}
        hero={
          goals.length > 0
            ? {
                value: tr("figureOf", {
                  value: goals.filter((goal) => goal.state === "achieved").length,
                  count: goals.length,
                }),
                label: tr(goals.length === 1 ? "goalMet" : "goalsMet"),
              }
            : undefined
        }
        numbers={numbers}
        note={
          <>
            {compared && <span>{tr("goalsAgainst")}</span>}
            {report.confidence === "too_few" && (
              <span>{tr("weeklyTooFew", { battles: report.battles })}</span>
            )}
            {report.confidence === "preliminary" && (
              <span>{tr("weeklyPreliminary", { battles: report.battles })}</span>
            )}
          </>
        }
      />
      <section className="goals" aria-label={tr("weeklyGoalsLabel")}>
        {goals.length === 0 && <p className="quiet">{tr("weeklyNoGoals")}</p>}
        {goals.map((goal) => (
          <GoalBar
            key={goal.kind}
            goal={goal}
            hot={hot === goal.kind}
            completed={completed.has(goal.kind)}
          />
        ))}
      </section>
      <section className="fact challenge">
        {challenge ? (
          <Challenge
            key={challenge.id}
            challenge={challenge}
            onNew={() => setReplaced(challenge.id)}
            onChanged={onChanged}
          />
        ) : offers && "failed" in offers ? (
          <ErrorNote code={offers.failed} onRetry={reload} />
        ) : offers && sessionId && offers.suggestions.length > 0 ? (
          <Suggestions
            sessionId={sessionId}
            suggestions={offers.suggestions}
            onChanged={onChanged}
          />
        ) : (
          <p className="quiet">{tr("goalsEmpty")}</p>
        )}
      </section>
    </Screen>
  );
}
