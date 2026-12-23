/** The numbers of a mark that Tanks and Session both show. */
import type { HeadNumber } from "../../components/layout";
import { useLanguage } from "../../i18n/language";
import { signedNumber } from "../../lib/format";
import { MARK_THRESHOLDS, neededAverage, signedPoints } from "../../lib/moe";
import type { MoeTank } from "../../types";

const TOP = MARK_THRESHOLDS[2];

export function useMarkNumbers(tank: MoeTank): { needed: HeadNumber[]; lastChange: HeadNumber } {
  const { language, tr } = useLanguage();
  const needed: HeadNumber[] =
    tank.next !== null && tank.neededAverage !== null
      ? [
          {
            key: "needed",
            value: neededAverage(tank, language),
            label: tr("markNeeded", { percent: tank.next }),
          },
        ]
      : tank.marks === MARK_THRESHOLDS.length && tank.percent >= TOP
        ? [
            {
              key: "needed",
              value: signedPoints(tank.percent - TOP, language),
              label: tr("markSurplus", { percent: TOP }),
            },
          ]
        : [];
  return {
    // None when the mark is too far for an estimate, or its percent is there without it.
    needed,
    lastChange: {
      key: "change",
      value: signedNumber(tank.averageChange, language),
      label: tr("markLastBattle"),
    },
  };
}
