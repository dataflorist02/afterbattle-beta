/** History → Battles: the numbers of the battles that match, both filters, then day by day. */
import { useMemo, useRef, useState, type ReactNode } from "react";
import { api } from "../../api";
import { useDataVersion } from "../../app/dataVersion";
import { Combobox, type Option } from "../../components/Combobox";
import { HistoryRows } from "../../components/HistoryRows";
import { ImportBar } from "../../components/ImportBar";
import {
  ErrorNote,
  ScreenHead,
  ScreenState,
  Wn8Off,
  type HeadNumber,
} from "../../components/layout";
import { ReadReplays } from "../../components/ReadReplays";
import { TankCombobox } from "../../components/TankCombobox";
import { TabPanel } from "../../components/TitleTabs";
import { useAsync } from "../../hooks/useAsync";
import { useLanguage } from "../../i18n/language";
import { startOfYear } from "../../lib/dates";
import { heatAgainst } from "../../lib/ember";
import { formatNumber, formatPercent } from "../../lib/format";
import { prefersReducedMotion, useArrivals, useFlip } from "../../lib/motion";
import { pluralWord } from "../../lib/plural";
import { mergeRefreshedPage } from "../../lib/pages";
import type {
  BattleHistoryCursor,
  BattleHistoryFilter,
  BattleHistoryItem,
  ImportProgressEvent,
} from "../../types";

const PAGE = 50;
const NONE: ReadonlySet<string> = new Set();

/** The record of the rows shown (most damage, the newest of equal ones): the hot spot. */
export function recordId(items: readonly BattleHistoryItem[]): string | null {
  let best: BattleHistoryItem | null = null;
  for (const item of items)
    if (item.damage !== null && (best === null || item.damage > (best.damage ?? -1))) best = item;
  return best?.battleId ?? null;
}

function filterFor(
  vehicleId: number | null,
  mapKey: string | null,
  cursor: BattleHistoryCursor | null,
): BattleHistoryFilter {
  return {
    vehicleId,
    mapKey,
    dataQuality: "all",
    wn8Availability: "all",
    dateFrom: null,
    dateTo: null,
    cursor,
    pageSize: PAGE,
  };
}

export function HistoryBattles({
  title,
  progress,
  xvmOn,
  canImport,
  initialVehicleId,
  initialMapKey,
  initialMapName,
  onOpenBattle,
  onOpenSettings,
}: {
  title: ReactNode;
  progress: ImportProgressEvent | null;
  xvmOn: boolean;
  /** The game folder is set: the empty history offers reading the battle files (spec 31 §5). */
  canImport: boolean;
  initialVehicleId: number | null;
  initialMapKey: string | null;
  initialMapName: string | null;
  onOpenBattle: (battleId: string) => void;
  onOpenSettings: () => void;
}) {
  const { language, tr } = useLanguage();
  const version = useDataVersion();
  const [vehicleId, setVehicleId] = useState<number | null>(initialVehicleId);
  const [mapKey, setMapKey] = useState<string | null>(initialMapKey);
  const tanks = useAsync(() => api.vehicleHistoryOverview(), [], {
    keepData: true,
    refreshKey: version,
  });
  // The numbers and the rows of one filter come together; the old ones stay until then.
  const { state, reload } = useAsync(
    async () => {
      const filtered = vehicleId !== null || mapKey !== null;
      const [totals, page] = await Promise.all([
        api.historyTotals(vehicleId, mapKey, filtered ? null : startOfYear(Date.now())),
        api.battleHistory(filterFor(vehicleId, mapKey, null)),
      ]);
      return { filtered, vehicleId, mapKey, totals, page };
    },
    [vehicleId, mapKey],
    { keepData: true, refreshKey: version },
  );
  const data = state.status === "ready" ? state.data : null;
  // Rows loaded with "Pokaż starsze", for the filter they were loaded with only; a refresh keeps
  // them below the refreshed first page (spec 29 §2).
  const filterKey = data ? `${data.vehicleId ?? ""}|${data.mapKey ?? ""}` : "";
  const [loaded, setLoaded] = useState<{
    filter: string;
    items: BattleHistoryItem[];
    next: BattleHistoryCursor | null;
  } | null>(null);
  const older = loaded?.filter === filterKey ? loaded : null;
  const [olderError, setOlderError] = useState<string | undefined | null>(null);
  const rows = useRef<HTMLDivElement>(null);
  // Spec 29 §6: a battle that arrives while History is open enters at the top and the rows that
  // moved glide down; never on a filter change, "Pokaż starsze" or entering the screen.
  const firstIds = data ? data.page.items.map((item) => item.battleId) : null;
  const arrivals = useArrivals(filterKey, firstIds, true);
  const moving = arrivals.length > 0 && !prefersReducedMotion();
  useFlip(rows, firstIds?.join(","), moving);
  const vehicles = tanks.state.status === "ready" ? tanks.state.data.vehicles : [];
  const maps = useMemo<Option<string>[]>(() => {
    const known = new Map<string, string>(
      initialMapKey ? [[initialMapKey, initialMapName ?? initialMapKey]] : [],
    );
    for (const map of data?.totals.maps ?? []) known.set(map.mapKey, map.mapName ?? map.mapKey);
    return [
      { id: null, name: tr("filterAll") },
      ...[...known]
        .map(([id, name]) => ({ id, name }))
        .sort((a, b) => a.name.localeCompare(b.name, language)),
    ];
  }, [data, initialMapKey, initialMapName, language, tr]);

  if (!data)
    return (
      <>
        <ScreenHead title={title} outline={state.status === "error" ? 0 : 4} />
        <TabPanel name="history" value="battles">
          {state.status === "error" ? (
            <ErrorNote code={state.code} onRetry={reload} />
          ) : (
            <div className="rows-outline" aria-hidden="true">
              {Array.from({ length: 8 }, (_, index) => (
                <span key={index} className="outline outline-row" />
              ))}
            </div>
          )}
        </TabPanel>
      </>
    );

  const { totals, page, filtered } = data;
  const items = older ? mergeRefreshedPage(page.items, older.items) : page.items;
  const next = older ? older.next : page.nextCursor;
  if (items.length === 0 && !filtered)
    return (
      <>
        <ScreenHead title={title} />
        <TabPanel name="history" value="battles">
          {progress ? (
            <>
              <ScreenState text={tr("historyFilling")} />
              <ImportBar progress={progress} />
            </>
          ) : (
            <ReadReplays text={tr("historyEmpty")} enabled={canImport} />
          )}
        </TabPanel>
      </>
    );

  const { battles, winRate, averageDamage, averageAssist, wn8 } = totals.totals;
  const numbers: HeadNumber[] = [
    { value: formatPercent(winRate, language), label: tr("figureWins") },
    { value: formatNumber(averageDamage, language), label: tr("figureDamage") },
    { value: formatNumber(averageAssist, language), label: tr("figureAssist") },
  ];
  if (xvmOn && wn8 !== null) numbers.push({ value: formatNumber(wn8, language), label: "WN8" });
  const averages = new Map(vehicles.map((tank) => [tank.vehicleId, tank.averageDamage]));
  const clear = () => {
    setVehicleId(null);
    setMapKey(null);
  };
  const showOlder = () => {
    if (!next) return;
    setOlderError(null);
    api.battleHistory(filterFor(data.vehicleId, data.mapKey, next)).then(
      (more) =>
        setLoaded({
          filter: filterKey,
          items: [...items, ...more.items],
          next: more.nextCursor,
        }),
      (error: { code?: string }) => setOlderError(error?.code),
    );
  };
  return (
    <>
      <ScreenHead
        title={title}
        hero={{
          value: formatNumber(battles, language),
          label: tr(filtered ? "historyFiltered" : "historyInYear", {
            what: pluralWord(battles, "bitwa", language),
          }),
        }}
        numbers={numbers}
        note={!xvmOn && <Wn8Off onOpenSettings={onOpenSettings} />}
      />
      <TabPanel name="history" value="battles">
        <div className="filters">
          <TankCombobox
            look="filter"
            label={tr("filterTank")}
            tanks={vehicles}
            value={vehicleId}
            onChange={setVehicleId}
            allLabel={tr("filterAll")}
          />
          <Combobox
            look="filter"
            label={tr("filterMap")}
            options={maps}
            value={mapKey}
            onChange={setMapKey}
            none={tr("comboNoMap")}
            search={tr("comboSearchMap")}
          />
          {filtered && (
            <button type="button" className="act" onClick={clear}>
              {tr("filterClear")}
            </button>
          )}
          {tanks.state.status === "error" && (
            <p className="state-error" role="alert">
              {tr("tanksListError")}{" "}
              <button type="button" className="act" onClick={tanks.reload}>
                {tr("retry")}
              </button>
            </p>
          )}
        </div>
        {items.length === 0 ? (
          <ScreenState text={tr("filterEmpty")} />
        ) : (
          <div ref={rows}>
            <HistoryRows
              items={items}
              days={totals.days}
              highestDamage={totals.highestDamage}
              onOpenBattle={onOpenBattle}
              entering={moving ? new Set(arrivals) : NONE}
              heat={(item) =>
                item.vehicleId === null
                  ? null
                  : heatAgainst(item.damage, averages.get(item.vehicleId))
              }
              hotId={recordId(items)}
            />
          </div>
        )}
        {olderError !== null && <ErrorNote code={olderError} />}
        {next && (
          <button type="button" className="act" onClick={showOlder}>
            {tr("showOlder")}
          </button>
        )}
      </TabPanel>
    </>
  );
}
