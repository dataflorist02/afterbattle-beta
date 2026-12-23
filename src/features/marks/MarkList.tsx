/** Every tank with a mark (spec 38, stage 6), the closest to its next one first. */
import { useState } from "react";
import { HelpLink } from "../../components/HelpLink";
import { useTankLabel } from "../../components/TankName";
import { useLanguage } from "../../i18n/language";
import { formatNumber } from "../../lib/format";
import {
  MARK_CHANGE_BATTLES,
  MARK_THRESHOLDS,
  formatMark,
  markMissing,
  neededAverage,
  signedPoints,
} from "../../lib/moe";
import { countOf } from "../../lib/plural";
import type { MoeTank } from "../../types";
import { MarkGauge } from "./MarkGauge";

const SHOWN = 12;

export function MarkList({
  tanks,
  current,
  onChoose,
}: {
  tanks: readonly MoeTank[];
  /** The tank of the screen. */
  current: number;
  onChoose: (vehicleId: number) => void;
}) {
  const { language, tr } = useLanguage();
  const label = useTankLabel();
  const [all, setAll] = useState(false);
  const [first] = tanks;
  if (!first) return null;
  const name = (tank: MoeTank) => label(tank.vehicleKey, tank.tankName).short;
  const missing = markMissing(first);
  return (
    <section className="fact mark-list" aria-labelledby="mark-list-h">
      <h2 id="mark-list-h" className="column-title">
        <span className="big big-44">{name(first)}</span>{" "}
        <span className="label">
          {tr(first.marks === MARK_THRESHOLDS.length ? "markAllThree" : "markClosest")}
        </span>{" "}
        {missing !== null && <span className="label">{tr("markMissing", { count: missing })}</span>}{" "}
        <HelpLink entry="marks" />
      </h2>
      <div className="mark-columns label-13 quiet" aria-hidden="true">
        <span>{tr("markColumnTank")}</span>
        <span />
        <span>{tr("markColumnMark")}</span>
        <span>{countOf(MARK_CHANGE_BATTLES, "bitwa", language)}</span>
        <span>{tr("markColumnHolds")}</span>
        <span>{tr("markColumnNeeds")}</span>
      </div>
      {(all ? tanks : tanks.slice(0, SHOWN)).map((tank) => (
        <button
          key={tank.vehicleId}
          type="button"
          className="row-link mark-row"
          aria-current={tank.vehicleId === current ? "true" : undefined}
          onClick={() => onChoose(tank.vehicleId)}
        >
          <span className="mark-tank">{name(tank)}</span>
          <MarkGauge tank={tank} />
          <span className="big big-30">{formatMark(tank.percent)}</span>
          <span className="big big-30 mark-soft">{signedPoints(tank.changeThirty, language)}</span>
          <span className="big big-30 mark-soft">{formatNumber(tank.average, language)}</span>
          <span className="big big-30">{neededAverage(tank, language)}</span>
        </button>
      ))}
      {!all && tanks.length > SHOWN && (
        <button type="button" className="act map-all" onClick={() => setAll(true)}>
          {tr("markAll", { count: tanks.length })}
        </button>
      )}
    </section>
  );
}
