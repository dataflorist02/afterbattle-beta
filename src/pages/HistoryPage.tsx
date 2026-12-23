/**
 * History (spec 38, stage 3): the views are the title. Sessions: this year's sessions, the last
 * sixty as a thermogram and their plates; Battles: the battles of the year or of the filters,
 * day by day; the year as a blade, from ten ended sessions in it. The background stays as usual here.
 */
import { useCallback, useState } from "react";
import { api } from "../api";
import { useDataVersion } from "../app/dataVersion";
import { Screen } from "../components/layout";
import { TitleTabs } from "../components/TitleTabs";
import { useLiveTemperature } from "../features/live/store";
import { useAsync } from "../hooks/useAsync";
import { useLanguage } from "../i18n/language";
import type { AppSnapshot, ImportProgressEvent } from "../types";
import { HistoryBattles } from "./history/HistoryBattles";
import { HistorySessions } from "./history/HistorySessions";
import { HistoryYear } from "./history/HistoryYear";

export type HistoryTab = "sessions" | "battles" | "year";

export function HistoryPage({
  snapshot,
  progress,
  onOpenBattle,
  onOpenPlate,
  onOpenSession,
  onOpenSettings,
  initialVehicleId = null,
  initialMapKey = null,
  initialMapName = null,
  initialTab = "sessions",
  entranceMotion = true,
}: {
  snapshot: AppSnapshot;
  progress: ImportProgressEvent | null;
  onOpenBattle: (battleId: string) => void;
  onOpenPlate: (sessionId: string) => void;
  onOpenSession: (sessionId: string) => void;
  onOpenSettings: () => void;
  initialVehicleId?: number | null;
  initialMapKey?: string | null;
  initialMapName?: string | null;
  initialTab?: HistoryTab;
  /** False when returning from a Battle: the list reappears without motion. */
  entranceMotion?: boolean;
}) {
  const { tr } = useLanguage();
  useLiveTemperature(null, "none");
  const [tab, setTab] = useState<HistoryTab>(initialTab);
  // The screen comes in once per visit, not again with the other view.
  const [enter, setEnter] = useState(entranceMotion);
  const choose = useCallback((next: HistoryTab) => {
    setEnter(false);
    setTab(next);
  }, []);
  const version = useDataVersion();
  const known = useAsync(() => api.bladeYears(), [], { keepData: true, refreshKey: version });
  const years = known.state.status === "ready" ? known.state.data : [];
  const [chosen, setChosen] = useState<number | null>(null);
  const year = chosen !== null && years.includes(chosen) ? chosen : (years[0] ?? null);
  const shown = tab === "year" && year === null ? "sessions" : tab;
  const title = (
    <TitleTabs<HistoryTab>
      name="history"
      title={tr("historyTitle")}
      tabs={[
        { value: "sessions", label: tr("historySessions") },
        { value: "battles", label: tr("historyBattles") },
        ...(year === null ? [] : [{ value: "year" as const, label: tr("historyYear", { year }) }]),
      ]}
      value={shown}
      onChange={choose}
    />
  );
  return (
    <Screen enter={enter}>
      {shown === "year" && year !== null ? (
        <HistoryYear title={title} year={year} years={years} onYear={setChosen} />
      ) : shown === "sessions" ? (
        <HistorySessions title={title} onOpenPlate={onOpenPlate} onOpenSession={onOpenSession} />
      ) : (
        <HistoryBattles
          title={title}
          progress={progress}
          xvmOn={snapshot.advancedStatus.xvmEnabled}
          canImport={snapshot.sourceStatus.configured}
          initialVehicleId={initialVehicleId}
          initialMapKey={initialMapKey}
          initialMapName={initialMapName}
          onOpenBattle={onOpenBattle}
          onOpenSettings={onOpenSettings}
        />
      )}
    </Screen>
  );
}
