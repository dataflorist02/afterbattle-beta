/** Tanks, the mark of one tank (spec 38, stage 6): its percent, its way and all the others. */
import type { ReactNode } from "react";
import { api } from "../../api";
import { useDataVersion } from "../../app/dataVersion";
import { ImportBar } from "../../components/ImportBar";
import { ErrorNote, ScreenHead, ScreenState } from "../../components/layout";
import { ReadReplays } from "../../components/ReadReplays";
import { useAsync } from "../../hooks/useAsync";
import { useLanguage } from "../../i18n/language";
import { formatNumber, formatTier } from "../../lib/format";
import { MARK_CHANGE_BATTLES, MARK_FIRST_TIER, formatMark, signedPoints } from "../../lib/moe";
import type { ImportProgressEvent, MoeTank, VehicleHistorySummary } from "../../types";
import { ChartViews, type ViewSwitch } from "./ChartViews";
import { MarkChart } from "./MarkChart";
import { MarkList } from "./MarkList";
import { useMarkNumbers } from "./numbers";

/** What the screen needs to offer reading the replays. */
export interface Reading {
  /** Whether there is a game folder to read. */
  enabled: boolean;
  progress: ImportProgressEvent | null;
}

interface HeadProps {
  title: ReactNode;
  facts: readonly ReactNode[];
}

function MarkHead({ mark, ...head }: HeadProps & { mark: MoeTank }) {
  const { language, tr } = useLanguage();
  const { needed, lastChange } = useMarkNumbers(mark);
  return (
    <ScreenHead
      {...head}
      hero={{
        value: formatMark(mark.percent),
        label: (
          <span className="mark-label">
            <span>{tr("markHero")}</span>{" "}
            <span>{tr("figureOf", { value: mark.marks, count: 3 })}</span>
          </span>
        ),
      }}
      numbers={[
        { key: "holds", value: formatNumber(mark.average, language), label: tr("markHolds") },
        ...needed,
        lastChange,
        {
          key: "thirty",
          value: signedPoints(mark.changeThirty, language),
          label: tr("markLastBattles", { count: MARK_CHANGE_BATTLES }),
        },
      ]}
    />
  );
}

export function TankMark({
  tank,
  views,
  reading,
  onChoose,
  onOpenBattle,
  ...head
}: HeadProps & {
  tank: VehicleHistorySummary;
  views: ViewSwitch;
  reading: Reading;
  onChoose: (vehicleId: number) => void;
  onOpenBattle: (battleId: string) => void;
}) {
  const { tr } = useLanguage();
  const version = useDataVersion();
  const id = tank.vehicleId;
  // As the damage: another tank keeps the numbers on screen until its own arrive.
  const { state, reload } = useAsync(
    async () => {
      const [overview, battles] = await Promise.all([api.moe(), api.moeVehicle(id)]);
      return { id, overview, battles };
    },
    [id],
    { keepData: true, refreshKey: version },
  );
  if (state.status !== "ready")
    return (
      <>
        <ScreenHead {...head} outline={state.status === "error" ? 0 : 4} />
        <div className="tank-part">
          <ChartViews {...views} />
        </div>
        {state.status === "error" && <ErrorNote code={state.code} onRetry={reload} />}
      </>
    );
  const { overview, battles } = state.data;
  const mark = overview.tanks.find((item) => item.vehicleId === state.data.id);
  const list = <MarkList tanks={overview.tanks} current={id} onChoose={onChoose} />;
  if (mark && battles.length > 0)
    return (
      <>
        <MarkHead {...head} mark={mark} />
        <MarkChart battles={battles} tank={mark} views={views} onOpen={onOpenBattle} />
        {list}
      </>
    );
  const low = overview.ready && tank.tier !== null && tank.tier < MARK_FIRST_TIER;
  return (
    <>
      <ScreenHead {...head} />
      <div className="tank-part">
        <ChartViews {...views} />
      </div>
      {low ? (
        <ScreenState text={tr("markLowTier", { tier: formatTier(MARK_FIRST_TIER) ?? "" })} />
      ) : reading.progress ? (
        <ImportBar progress={reading.progress} />
      ) : (
        <ReadReplays
          text={tr(overview.ready ? "markNone" : "markUnread")}
          enabled={reading.enabled}
        />
      )}
      {list}
    </>
  );
}
