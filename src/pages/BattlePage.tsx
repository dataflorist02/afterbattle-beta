/**
 * Battle (spec 38, stage 4): the damage, the moment of the battle and its timeline: 30 anonymous
 * lines that play once and can be dragged through. A battle whose stored data do not add up has
 * its numbers in the row instead, without a hole.
 */
import { useId, useLayoutEffect, useState, useSyncExternalStore } from "react";
import { api } from "../api";
import { useDataVersion } from "../app/dataVersion";
import { outcomeKey } from "../lib/outcome";
import { Icon } from "../components/Icon";
import {
  ErrorNote,
  Foot,
  HeadOutline,
  Screen,
  ScreenHead,
  Temperature,
  useEscape,
  type HeadNumber,
} from "../components/layout";
import { useTankLabel } from "../components/TankName";
import { Moment, score } from "../features/battle/Moment";
import { MoreNumbers } from "../features/battle/MoreNumbers";
import { Timeline, useSpace } from "../features/battle/Timeline";
import { useLiveTemperature } from "../features/live/store";
import { useAsync } from "../hooks/useAsync";
import { useLanguage } from "../i18n/language";
import type { UiKey } from "../i18n/ui";
import { relativeDay } from "../lib/dates";
import { heatAgainst } from "../lib/ember";
import {
  NBSP,
  formatDuration,
  formatNumber,
  formatPercent,
  formatTime,
  relativeChange,
  signedNumber,
  signedPercent,
} from "../lib/format";
import { prefersReducedMotion } from "../lib/motion";
import { countLabel } from "../lib/plural";
import { formatMark } from "../lib/moe";
import { BattleClock, playedBattles, type ClockPhase } from "../lib/timeline";
import type {
  Battle,
  BattleDetailView,
  BattleTimeline,
  MoeBattle,
  VehicleHistoryOverview,
} from "../types";

type OpenMap = (mapKey: string, mapName: string | null) => void;

interface BattleData {
  detail: BattleDetailView;
  timeline: BattleTimeline | null;
  /** The player's own average damage on the battle's tank. */
  average: number | null;
  /** The Mark of Excellence after the battle (stage 6). */
  mark: MoeBattle | null;
}

/** Outside the statistics a battle is compared with nothing. */
const isCounted = ({ view }: BattleDetailView) =>
  view.feedback.every(
    (item) => item.code !== "battle_not_counted" && item.code !== "battle_partial",
  );

function averageOn(battle: Battle, tanks: VehicleHistoryOverview | null): number | null {
  const tank =
    tanks?.vehicles.find((item) => item.vehicleId === battle.wgTankId) ??
    tanks?.vehicles.find((item) => item.vehicleKey === battle.vehicleKey);
  return tank?.averageDamage ?? null;
}

const PLAY_KEYS: Record<ClockPhase, UiKey> = {
  start: "play",
  playing: "pause",
  paused: "resume",
  end: "play",
};

function PlayButton({ clock }: { clock: BattleClock }) {
  const { tr } = useLanguage();
  const phase = useSyncExternalStore(
    (listener) => clock.subscribe(listener),
    () => clock.phase,
  );
  return (
    <button type="button" className="act battle-play" onClick={() => clock.toggle()}>
      {tr(PLAY_KEYS[phase])}
    </button>
  );
}

/** The parts of the screen that a battle with a timeline and one without share. */
function useBattleNumbers({ detail, average, mark }: BattleData) {
  const { language, tr } = useLanguage();
  const tankLabel = useTankLabel();
  const { battle } = detail.view;
  const count = (value: number | null | undefined) => formatNumber(value, language);
  const change = relativeChange(battle.damage, average);
  const wn8: HeadNumber[] =
    detail.wn8.value === null ? [] : [{ value: count(detail.wn8.value), label: "WN8" }];
  const shots = battle.shots ?? 0;
  const hits = battle.directEnemyHits ?? battle.hits;
  const marks: HeadNumber[] = !mark
    ? []
    : mark.averageChange === null
      ? [
          {
            value: formatMark(mark.percent),
            label: tr("markOf", { tank: tankLabel(battle.vehicleKey, battle.tankName).short }),
          },
        ]
      : [
          {
            value: signedNumber(mark.averageChange, language),
            label: (
              <span className="mark-label">
                <span>{tr("markBattle")}</span> <span>{formatMark(mark.percent)}</span>
              </span>
            ),
          },
        ];
  return {
    mark: marks,
    average: { value: change === null ? "—" : signedPercent(change), label: tr("damageVsAverage") },
    assist: { value: count(battle.assist), label: tr("statAssist") },
    wn8,
    accuracy: {
      value: formatPercent(shots > 0 && hits !== null ? (hits / shots) * 100 : null, language),
      label: tr("factAccuracy"),
    },
    penetrations: {
      value: count(battle.piercingEnemyHits ?? battle.penetrations),
      label: tr("numberPenetrations"),
    },
    spotted: { value: count(battle.spots), label: tr("statSpotted") },
    blocked: { value: count(battle.blocked), label: tr("statBlocked") },
    kills: {
      value: count(battle.frags),
      label: countLabel(battle.frags, "kills", language),
    },
  };
}

function useHead({ detail, average }: BattleData, onBack: () => void) {
  const { language, tr } = useLanguage();
  const tankLabel = useTankLabel();
  const { battle } = detail.view;
  const heat = heatAgainst(battle.damage, average);
  useLiveTemperature(heat, "screen");
  return {
    title: tr("battleTitle", {
      result: tr(outcomeKey(battle.outcome)),
      map: battle.mapName ?? "—",
    }),
    facts: [
      tr("battleWhen", {
        date: relativeDay(battle.battleTime, Date.now(), language),
        time: formatTime(battle.battleTime, language),
      }),
      formatDuration(battle.durationSeconds),
      tankLabel(battle.vehicleKey, battle.tankName).full,
      heat && <Temperature heat={heat} />,
    ],
    hero: {
      value: formatNumber(battle.damage, language),
      label: countLabel(battle.damage, "damage", language),
    },
    onBack,
  };
}

function Note({ detail }: { detail: BattleDetailView }) {
  const { tr } = useLanguage();
  if (isCounted(detail)) return null;
  return (
    <p className="battle-note label-13" role="note">
      {tr(detail.view.battle.dataQuality === "full" ? "notCounted" : "partialBattle")}
    </p>
  );
}

function BattleFoot({
  data,
  facts,
  clock = null,
  onOpenBattle,
  onOpenMap,
}: {
  data: BattleData;
  facts: readonly HeadNumber[];
  /** Null when the time does not play: no timeline, or reduced motion. */
  clock?: BattleClock | null;
  onOpenBattle: (battleId: string) => void;
  onOpenMap: OpenMap;
}) {
  const { tr } = useLanguage();
  const [more, setMore] = useState(false);
  const moreId = useId();
  const { previousBattleId, nextBattleId } = data.detail;
  const neighbour = (battleId: string | null, name: UiKey) =>
    battleId && (
      <button type="button" className="act" onClick={() => onOpenBattle(battleId)}>
        {tr(name)}
      </button>
    );
  return (
    <>
      <Foot
        facts={facts}
        actions={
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
        }
      >
        {clock && <PlayButton clock={clock} />}
        {neighbour(previousBattleId, "battlePrevious")}
        {neighbour(nextBattleId, "battleNext")}
      </Foot>
      {more && (
        <MoreNumbers
          id={moreId}
          detail={data.detail}
          timeline={data.timeline}
          average={data.average}
          counted={isCounted(data.detail)}
          onOpenMap={onOpenMap}
        />
      )}
    </>
  );
}

interface BodyProps {
  data: BattleData;
  onBack: () => void;
  onOpenBattle: (battleId: string) => void;
  onOpenMap: OpenMap;
}

function BattleInTime({
  data,
  timeline,
  onBack,
  ...open
}: BodyProps & { timeline: BattleTimeline }) {
  const { battle } = data.detail.view;
  const version = useDataVersion();
  const tank = useTankLabel()(battle.vehicleKey, battle.tankName).short;
  const head = useHead(data, onBack);
  const numbers = useBattleNumbers(data);
  const last = numbers.mark.length > 0 ? numbers.mark : [numbers.accuracy];
  const [clock] = useState(() => new BattleClock(timeline.durationSeconds));
  const [still] = useState(prefersReducedMotion);
  // Counted from the own battles after the screen is there.
  const counted = useAsync(() => api.stateOdds(battle.arenaId), [battle.arenaId], {
    refreshKey: version,
  });
  const odds = counted.state.status === "ready" ? counted.state.data : null;
  useLayoutEffect(() => {
    if (still || playedBattles.has(battle.arenaId)) return;
    playedBattles.add(battle.arenaId);
    clock.play();
  }, [battle.arenaId, clock, still]);
  useSpace(still ? null : clock);
  return (
    <>
      <ScreenHead
        {...head}
        row={<Moment battle={battle} timeline={timeline} odds={odds} clock={clock} />}
      />
      <Note detail={data.detail} />
      <Timeline
        timeline={timeline}
        tank={tank}
        lossPoints={odds?.lossPoints ?? null}
        clock={clock}
      />
      <BattleFoot
        data={data}
        facts={[numbers.average, numbers.assist, ...numbers.wn8, ...last]}
        clock={still ? null : clock}
        {...open}
      />
    </>
  );
}

function BattleInNumbers({ data, onBack, ...open }: BodyProps) {
  const { tr } = useLanguage();
  const head = useHead(data, onBack);
  const numbers = useBattleNumbers(data);
  const { teams } = data.detail;
  return (
    <>
      <ScreenHead
        {...head}
        numbers={[
          ...(teams
            ? [{ value: score(teams.own.kills, teams.enemy.kills), label: tr("momentScore") }]
            : []),
          numbers.kills,
          numbers.assist,
          ...numbers.wn8,
          numbers.average,
          ...numbers.mark,
        ]}
      />
      <Note detail={data.detail} />
      <BattleFoot
        data={data}
        facts={[numbers.accuracy, numbers.penetrations, numbers.spotted, numbers.blocked]}
        {...open}
      />
    </>
  );
}

export function BattlePage({
  battleId,
  onBack,
  onOpenBattle = () => undefined,
  onOpenMap = () => undefined,
}: {
  battleId: string;
  onBack: () => void;
  /** The battle before or after it in its session. */
  onOpenBattle?: (battleId: string) => void;
  onOpenMap?: OpenMap;
}) {
  const version = useDataVersion();
  useEscape(onBack);
  const { state, reload } = useAsync(
    async (): Promise<BattleData> => {
      const [detail, timeline, tanks, mark] = await Promise.all([
        api.battleView(battleId),
        api.battleTimeline(battleId).catch(() => null),
        api.vehicleHistoryOverview().catch(() => null),
        api.moeBattle(battleId).catch(() => null),
      ]);
      return {
        mark,
        detail,
        timeline,
        average: isCounted(detail) ? averageOn(detail.view.battle, tanks) : null,
      };
    },
    [battleId],
    { refreshKey: version },
  );
  if (state.status === "loading")
    return (
      <Screen enter={false}>
        <HeadOutline title={NBSP} onBack={onBack} />
      </Screen>
    );
  if (state.status === "error")
    return (
      <Screen>
        <ScreenHead title={NBSP} onBack={onBack} />
        <ErrorNote code={state.code} onRetry={reload} />
      </Screen>
    );
  const body = { data: state.data, onBack, onOpenBattle, onOpenMap };
  const { timeline } = state.data;
  return (
    <Screen>
      {timeline ? (
        <BattleInTime key={timeline.durationSeconds} timeline={timeline} {...body} />
      ) : (
        <BattleInNumbers {...body} />
      )}
    </Screen>
  );
}
