/**
 * The row of numbers over the timeline (spec 38, 4B): it belongs to the chosen moment. The time
 * writes them itself, each only when it changed, so nothing renders while the battle plays.
 */
import { useLayoutEffect, useRef } from "react";
import { outcomeKey } from "../../lib/outcome";
import { useLanguage } from "../../i18n/language";
import { NBSP, formatDuration, formatPercent } from "../../lib/format";
import { countLabel, countOf } from "../../lib/plural";
import { MIN_STATE_BATTLES, momentAt, oddsAt, type BattleClock } from "../../lib/timeline";
import type { Battle, BattleStateOdds, BattleTimeline } from "../../types";

const COLUMNS = ["time", "score", "alive", "kills", "end"] as const;
type Column = (typeof COLUMNS)[number];
type Written = Record<Column, [value: string, label: string]>;

/** "8 : 4", destroyed by the player's team and of it. */
export const score = (own: number | null, enemy: number | null) =>
  `${own ?? "—"}${NBSP}:${NBSP}${enemy ?? "—"}`;

export function Moment({
  battle,
  timeline,
  odds,
  clock,
}: {
  battle: Battle;
  timeline: BattleTimeline;
  /** Null until they are counted. */
  odds: BattleStateOdds | null;
  clock: BattleClock;
}) {
  const { language, tr } = useLanguage();
  const row = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const words = (): Written => {
      const second = Math.floor(clock.second);
      const moment = momentAt(timeline, second);
      const state = oddsAt(odds, moment);
      let end: Written["end"];
      if (moment.ended)
        end = [
          battle.outcome === "unknown" ? "—" : tr(outcomeKey(battle.outcome)).toLocaleLowerCase(),
          tr("momentEnd"),
        ];
      else if (!state) end = ["…", tr("momentOdds")];
      else if (state.winShare === null || state.battles < MIN_STATE_BATTLES)
        end = ["…", tr("momentTooFew")];
      else
        end = [
          formatPercent(state.winShare, language),
          `${tr("momentOdds")}, ${countOf(state.battles, "bitwa", language)}`,
        ];
      return {
        time: [
          formatDuration(second),
          tr("momentOf", { time: formatDuration(timeline.durationSeconds) }),
        ],
        score: [score(moment.destroyed, moment.lost), tr("momentScore")],
        alive: [tr("momentAliveOf", { own: moment.own, enemy: moment.enemy }), tr("momentAlive")],
        kills:
          moment.kills === null
            ? [String(battle.frags ?? "—"), tr("killsInBattle")]
            : [String(moment.kills), countLabel(moment.kills, "kills", language)],
        end,
      };
    };
    const write = () => {
      const next = words();
      COLUMNS.forEach((column, index) => {
        const parts = row.current?.children[index]?.children;
        next[column].forEach((text, part) => {
          const place = parts?.[part];
          if (place && place.textContent !== text) place.textContent = text;
        });
      });
    };
    write();
    return clock.subscribe(write);
  }, [battle, timeline, odds, clock, language, tr]);
  return (
    <div ref={row} className="head-numbers battle-moment">
      {COLUMNS.map((column) => (
        <div key={column} data-live-text="row">
          <span className="big big-52" />
          <span className="label-13" />
        </div>
      ))}
    </div>
  );
}
