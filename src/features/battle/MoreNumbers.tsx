/** The numbers of a battle that open with a click (spec 38, stage 4): own, both teams, the map. */
import { api } from "../../api";
import { useDataVersion } from "../../app/dataVersion";
import { useAsync } from "../../hooks/useAsync";
import { useLanguage } from "../../i18n/language";
import {
  formatDuration,
  formatNumber,
  formatPercent,
  formatPercentile,
  formatThousands,
} from "../../lib/format";
import type { BattleDetailView, BattleTimeline, TeamComparison, TeamTotals } from "../../types";

type Row = readonly [label: string, value: string];

function Numbers({ rows }: { rows: readonly Row[] }) {
  return (
    <dl className="numbers">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd className="big big-30">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function tiers(team: TeamTotals): string {
  if (team.tierMin === null || team.tierMax === null) return "—";
  return team.tierMin === team.tierMax ? String(team.tierMin) : `${team.tierMin}–${team.tierMax}`;
}

/** Totals of both teams only (D17): no player list anywhere. */
function Teams({ teams: { own, enemy } }: { teams: TeamComparison }) {
  const { language, tr } = useLanguage();
  const thousands = (value: number | null) => formatThousands(value, language);
  const count = (value: number | null) => formatNumber(value, language);
  const both = (left: string, right: string) => `${left} : ${right}`;
  return (
    <>
      <p className="label-13">{both(tr("yourTeam"), tr("timelineEnemies"))}</p>
      <Numbers
        rows={[
          [tr("numberTeamDamage"), both(thousands(own.damage), thousands(enemy.damage))],
          [tr("statAssist"), both(thousands(own.assist), thousands(enemy.assist))],
          [tr("statSpotted"), both(count(own.spotted), count(enemy.spotted))],
          [tr("numberSurvivors"), both(count(own.survivors), count(enemy.survivors))],
          [tr("numberTiers"), both(tiers(own), tiers(enemy))],
          [tr("numberPlatoons"), both(count(own.platoons), count(enemy.platoons))],
        ]}
      />
    </>
  );
}

/** "Ty na mapie …": every counted battle of the player on this map (E5-flare §4). */
function MapRecord({
  mapKey,
  map,
  onOpenMap,
}: {
  mapKey: string;
  map: string;
  onOpenMap: (mapKey: string, mapName: string | null) => void;
}) {
  const { language, tr } = useLanguage();
  const version = useDataVersion();
  const record = useAsync(() => api.mapRecord(mapKey), [mapKey], { refreshKey: version });
  if (record.state.status !== "ready" || record.state.data.battles === 0) return null;
  const { battles, winRate, averageDamage } = record.state.data;
  return (
    <section aria-labelledby="map-record-h">
      <h2 id="map-record-h" className="lead">
        {tr("mapRecordTitle", { map })}
      </h2>
      <p className="label-13">{tr("mapRecordNote")}</p>
      <Numbers
        rows={[
          [tr("mapRecordBattles"), formatNumber(battles, language)],
          [tr("mapRecordWins"), formatPercent(winRate, language)],
          [tr("mapRecordDamage"), formatNumber(averageDamage, language)],
        ]}
      />
      <button type="button" className="act" onClick={() => onOpenMap(mapKey, map)}>
        {tr("mapRecordAll")}
      </button>
    </section>
  );
}

export function MoreNumbers({
  id,
  detail,
  timeline,
  average,
  counted,
  onOpenMap,
}: {
  id: string;
  detail: BattleDetailView;
  timeline: BattleTimeline | null;
  /** The player's own average damage on this tank. */
  average: number | null;
  counted: boolean;
  onOpenMap: (mapKey: string, mapName: string | null) => void;
}) {
  const { language, tr } = useLanguage();
  const { teams } = detail;
  const { battle } = detail.view;
  const count = (value: number | null | undefined) => formatNumber(value, language);
  const loss = timeline?.loss ?? null;
  const hits = count(battle.directEnemyHits ?? battle.hits);
  const own: (Row | null)[] = [
    loss && [
      tr("numberAfterLoss"),
      tr("momentAliveOf", { own: loss.ownAlive, enemy: loss.enemyAlive }),
    ],
    loss && loss.revengeSeconds !== null
      ? [tr("numberRevenge"), formatDuration(loss.revengeSeconds)]
      : null,
    loss && [tr("numberLossOrder"), formatPercentile(loss.order, language)],
    battle.survived && detail.healthRemaining !== null && detail.maxHealth
      ? [
          tr("survivedOf", { max: count(detail.maxHealth) }),
          tr("hpValue", { hp: count(detail.healthRemaining) }),
        ]
      : null,
    [
      tr("numberHits"),
      battle.shots === null ? hits : tr("figureOf", { value: hits, count: battle.shots }),
    ],
    // Without a timeline these three stand under the row of numbers already.
    ...(timeline
      ? ([
          [tr("numberPenetrations"), count(battle.piercingEnemyHits ?? battle.penetrations)],
          [tr("statSpotted"), count(battle.spots)],
          [tr("statBlocked"), count(battle.blocked)],
        ] as Row[])
      : []),
    teams?.own.damage && battle.damage !== null
      ? [tr("numberTeamShare"), formatPercent((battle.damage / teams.own.damage) * 100, language)]
      : null,
    teams
      ? [tr("numberTeamMost"), tr(detail.mostDamageInTeam ? "survivedYes" : "survivedNo")]
      : null,
    average !== null ? [tr("numberUsualDamage"), count(average)] : null,
  ];
  return (
    <div id={id} className="more-body battle-more">
      <section aria-labelledby="you-h">
        <h2 id="you-h" className="lead">
          {tr("yourBattle")}
        </h2>
        <Numbers rows={own.filter((row) => row !== null)} />
      </section>
      {counted && battle.dataQuality === "full" && (
        <section aria-labelledby="teams-h">
          <h2 id="teams-h" className="lead">
            {tr("teams")}
          </h2>
          {teams ? <Teams teams={teams} /> : <p>{tr("teamsUnavailable")}</p>}
        </section>
      )}
      {battle.mapKey && (
        <MapRecord mapKey={battle.mapKey} map={battle.mapName ?? "—"} onOpenMap={onOpenMap} />
      )}
    </div>
  );
}
