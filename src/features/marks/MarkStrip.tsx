/**
 * The mark of the last played tank under the battles of a running session (spec 38, stage 6):
 * the percent, the last change, what holds it and what the next mark takes. It opens the mark.
 */
import { CountedNumber } from "../../components/layout";
import { useTankLabel } from "../../components/TankName";
import { useLanguage } from "../../i18n/language";
import { formatNumber } from "../../lib/format";
import { formatMark } from "../../lib/moe";
import type { MoeTank } from "../../types";
import { MarkGauge } from "./MarkGauge";
import { useMarkNumbers } from "./numbers";

export function MarkStrip({
  tank,
  animate,
  onOpen,
}: {
  tank: MoeTank;
  /** A battle has just come: the numbers count to their new values. */
  animate: boolean;
  onOpen: (vehicleId: number) => void;
}) {
  const { language, tr } = useLanguage();
  const label = useTankLabel();
  const { needed, lastChange } = useMarkNumbers(tank);
  const counted = (value: number, text: (value: number) => string) => (
    <CountedNumber value={value} animate={animate} text={(shown) => text(shown ?? 0)} />
  );
  const numbers = [
    {
      key: "percent",
      value: counted(tank.percent, formatMark),
      label: (
        <>
          <span>{tr("markOf", { tank: label(tank.vehicleKey, tank.tankName).short })}</span>{" "}
          <span>{tr("figureOf", { value: tank.marks, count: 3 })}</span>
        </>
      ),
    },
    lastChange,
    {
      key: "holds",
      value: counted(tank.average, (value) => formatNumber(value, language)),
      label: tr("markHolds"),
    },
    ...needed,
  ];
  return (
    <button
      type="button"
      className="session-slab mark-strip"
      onClick={() => onOpen(tank.vehicleId)}
    >
      <span className="mark-numbers">
        {numbers.map((number) => (
          <span key={number.key}>
            <span className="big big-44">{number.value}</span>{" "}
            <span className="label-13 mark-label">{number.label}</span>
          </span>
        ))}
      </span>
      <MarkGauge tank={tank} />
    </button>
  );
}
