/**
 * Tanks (spec 38, stage 5): the title chooses the tank; its last 20 battles against the player's
 * own average on it, the last 60 as a chart, the players of its tier and class, its best maps.
 * The other view of the chart is the mark on its gun (stage 6).
 */
import { useState, type ReactNode } from "react";
import { api } from "../api";
import { useDataVersion } from "../app/dataVersion";
import {
  ErrorNote,
  Screen,
  ScreenHead,
  ScreenState,
  Temperature,
  type HeadNumber,
} from "../components/layout";
import { TankCombobox } from "../components/TankCombobox";
import { useTankLabel } from "../components/TankName";
import type { ChartView } from "../features/marks/ChartViews";
import { TankMark, type Reading } from "../features/marks/TankMark";
import { TankChart } from "../features/tanks/TankChart";
import { TankMaps } from "../features/tanks/TankMaps";
import { TankPlayers } from "../features/tanks/TankPlayers";
import { useLiveTemperature } from "../features/live/store";
import { useAsync } from "../hooks/useAsync";
import { useLanguage } from "../i18n/language";
import { relativeDay } from "../lib/dates";
import { heatAgainst } from "../lib/ember";
import { formatNumber, formatPercent, formatTier, signedPercent } from "../lib/format";
import { countOf } from "../lib/plural";
import { MIN_TANK_BATTLES } from "../lib/tankHeat";
import { CLASS_KEYS } from "../lib/vehicleClass";
import type { VehicleForm, VehicleHistorySummary, VehicleMapSummary } from "../types";

/** The battles of the head when the tank has them all. */
const FORM_BATTLES = 20;

/** Where a tank's battles are opened in History. */
export interface TankBattles {
  vehicleId: number;
  mapKey?: string;
  mapName?: string;
}

/** The own average on the tank, when there are enough battles behind it to compare with. */
function comparedWith(form: VehicleForm): number | null {
  return form.averageBattles < MIN_TANK_BATTLES ? null : form.averageDamage;
}

function Tank({
  tank,
  title,
  view,
  reading,
  onView,
  onChoose,
  onOpenBattle,
  onOpenBattles,
}: {
  tank: VehicleHistorySummary;
  title: ReactNode;
  view: ChartView;
  reading: Reading;
  onView: (view: ChartView) => void;
  onChoose: (vehicleId: number) => void;
  onOpenBattle: (battleId: string) => void;
  onOpenBattles: (battles: TankBattles) => void;
}) {
  const { language, tr } = useLanguage();
  const label = useTankLabel();
  const version = useDataVersion();
  const id = tank.vehicleId;
  // Another tank keeps the numbers on screen until its own arrive (spec 29 §1).
  const { state, reload } = useAsync(
    async () => {
      const [form, report] = await Promise.all([api.vehicleForm(id), api.vehicleHistoryReport(id)]);
      return { form, maps: report.maps };
    },
    [id],
    { keepData: true, refreshKey: version },
  );
  const data = state.status === "ready" ? state.data : null;
  const recent = data?.form.recent;
  const average = data ? comparedWith(data.form) : null;
  const heat = heatAgainst(recent?.averageDamage, average);
  useLiveTemperature(heat, "screen");

  const vehicleClass = tank.vehicleClass.vehicleClass;
  const classKey = CLASS_KEYS[vehicleClass]?.[1];
  const facts = [
    [classKey && tr(classKey), formatTier(tank.tier)].filter(Boolean).join(" "),
    countOf(tank.totalBattles, "bitwa", language),
    tank.lastBattleAt <= Date.now() &&
      tr("lastOn", { date: relativeDay(tank.lastBattleAt, Date.now(), language) }),
    heat && <Temperature heat={heat} />,
  ];
  if (view === "mark")
    return (
      <TankMark
        tank={tank}
        title={title}
        facts={facts}
        views={{ view, onView }}
        reading={reading}
        onChoose={onChoose}
        onOpenBattle={onOpenBattle}
      />
    );
  if (!data)
    return (
      <>
        <ScreenHead title={title} facts={facts} outline={state.status === "error" ? 0 : 4} />
        {state.status === "error" ? (
          <ErrorNote code={state.code} onRetry={reload} />
        ) : (
          <span className="outline outline-tank" aria-hidden="true" />
        )}
      </>
    );

  const { form, maps } = data;
  const openMap = (map: VehicleMapSummary | null) =>
    onOpenBattles({
      vehicleId: id,
      mapKey: map?.mapKey,
      mapName: map?.mapName ?? undefined,
    });
  const numbers: HeadNumber[] = [
    { value: formatPercent(form.recent.winRate, language), label: tr("figureWins") },
    { value: formatNumber(form.recent.averageAssist, language), label: tr("figureAssist") },
    { value: formatPercent(form.recent.survivalRate, language), label: tr("tankSurvival") },
  ];
  if (heat) numbers.push({ value: signedPercent(Math.round(heat.change)), label: tr("tankVsOwn") });
  const played = form.recent.battles > 0;
  return (
    <>
      <ScreenHead
        title={title}
        facts={facts}
        hero={
          played
            ? {
                value: formatNumber(form.recent.averageDamage, language),
                label:
                  form.recent.battles === FORM_BATTLES
                    ? tr("tankLastBattles", { count: FORM_BATTLES })
                    : tr("tankFewBattles", { count: form.recent.battles }),
              }
            : undefined
        }
        numbers={played ? numbers : []}
      />
      {form.battles.length > 0 ? (
        <TankChart
          battles={form.battles}
          average={average}
          views={{ view, onView }}
          onOpen={onOpenBattle}
        />
      ) : (
        <ScreenState text={tr("tankNotPlayed")} />
      )}
      <div className="tank-columns">
        <TankPlayers tier={tank.tier} vehicleClass={vehicleClass} />
        <TankMaps
          maps={maps}
          average={average}
          tank={label(tank.vehicleKey, tank.tankName).short}
          onOpenBattles={openMap}
        />
      </div>
    </>
  );
}

export function TanksPage({
  initialVehicleId,
  initialView = "damage",
  reading,
  onOpenBattle,
  onOpenBattles,
  entranceMotion = true,
}: {
  initialVehicleId?: number;
  initialView?: ChartView;
  reading: Reading;
  onOpenBattle: (battleId: string) => void;
  onOpenBattles: (battles: TankBattles) => void;
  /** False when returning from a Battle: the screen reappears without motion. */
  entranceMotion?: boolean;
}) {
  const { tr } = useLanguage();
  const version = useDataVersion();
  const { state, reload } = useAsync(() => api.vehicleHistoryOverview(), [], {
    refreshKey: version,
  });
  const [selected, setSelected] = useState<number | undefined>(initialVehicleId);
  const [view, setView] = useState<ChartView>(initialView);
  if (state.status !== "ready")
    return (
      <Screen enter={entranceMotion}>
        <ScreenHead title={tr("tanksTitle")} outline={state.status === "error" ? 0 : 4} />
        {state.status === "error" && <ErrorNote code={state.code} onRetry={reload} />}
      </Screen>
    );
  const { vehicles } = state.data;
  const [mostPlayed] = [...vehicles].sort((a, b) => b.totalBattles - a.totalBattles);
  const current = vehicles.find((tank) => tank.vehicleId === selected) ?? mostPlayed;
  return (
    <Screen enter={entranceMotion}>
      {current ? (
        // No key on the tank: the screen stays when another one is chosen (spec 29 §1).
        <Tank
          tank={current}
          title={
            <>
              <h1 className="visually-hidden">{tr("tanksTitle")}</h1>
              <TankCombobox
                look="title"
                order="battles"
                label={tr("filterTank")}
                tanks={vehicles}
                value={current.vehicleId}
                onChange={(vehicleId) => vehicleId !== null && setSelected(vehicleId)}
              />
            </>
          }
          view={view}
          reading={reading}
          onView={setView}
          onChoose={(vehicleId) => {
            setSelected(vehicleId);
            window.scrollTo?.(0, 0);
          }}
          onOpenBattle={onOpenBattle}
          onOpenBattles={onOpenBattles}
        />
      ) : (
        <>
          <ScreenHead title={tr("tanksTitle")} />
          <ScreenState text={tr("noTanks")} />
        </>
      )}
    </Screen>
  );
}
