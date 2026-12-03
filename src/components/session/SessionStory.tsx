/**
 * Parts of the Session screen: the header (since spec 36 a plate of steel with the session's
 * facts and numbers), the battle-by-battle strip on the battles' maps (E5-flare §2) and the
 * session moments. The moments' rules come from `get_session_story` (Rust, deterministic).
 */
import { useRef } from "react";
import type { CSSProperties, ReactNode } from "react";
import { useLanguage } from "../../i18n/language";
import { formatNumber, formatPercent } from "../../lib/format";
import type { Battle, BattleOutcome, SessionMoment } from "../../types";
import { outcomeKey } from "../BattleTable";
import { MapBackdrop } from "../MapBackdrop";
import { useTankLabel } from "../TankName";
import { cascadeIndex, prefersReducedMotion, useFlip, type Direction } from "../../lib/motion";
import type { Heat } from "../../lib/ember";
import { EmberHeat, EmberNumber, EmberSweep } from "../Ember";
import { SteelCard } from "../SteelCard";
import { Facts } from "../ui";
import { HelpLink } from "../HelpLink";

/** A number and its short label under the card's figures (spec 36 B6): never a sentence. */
export interface CardNote {
  value: string;
  label: string;
}

/**
 * The header of the Session screen (spec 36 B6, B8): a plate of steel in the state of the
 * session's temperature, the session's day as the title, its facts under it and the numbers.
 * The map of the best battle is no longer behind it, and nothing judges the session.
 */
export function SessionHero({
  title,
  facts,
  figures,
  note = null,
  noteId,
  heat = null,
}: {
  /** "Wczorajsza sesja". */
  title: string;
  /** The hours, the battles and the temperature (`SessionFacts`). */
  facts: ReactNode;
  figures: ReactNode;
  /** The damage against the own average, or what the comparison still needs. */
  note?: CardNote | null;
  /** Lets a summary reference point at the damage note (spec 30 §8). */
  noteId?: string;
  /** The session's temperature (mean r − 1); null below three battles or without an average. */
  heat?: Heat | null;
}) {
  return (
    <SteelCard heat={heat} className="session-card" aria-labelledby="session-headline">
      <div className="steel-card-text">
        <h1 id="session-headline" className="flare-headline">
          {title}
        </h1>
        {facts}
      </div>
      {figures && <div className="flare-figures">{figures}</div>}
      {note && (
        <Facts id={noteId} className="card-note">
          <span className="card-note-value">{note.value}</span>
          <span>{note.label}</span>
          {/* Spec 33 §4: how the average is counted lives in "Jak to działa". */}
          <HelpLink entry="average" />
        </Facts>
      )}
    </SteelCard>
  );
}

export function Figure({
  value,
  label,
  main = false,
  delta = null,
  reserve,
  id,
}: {
  value: string;
  label: string;
  main?: boolean;
  /** Lets a summary reference highlight this number (spec 30 §8). */
  id?: string;
  /** A number that just changed (spec 29 §6): an overlay in the direction color, fading out. */
  delta?: { direction: Direction; key: number } | null;
  /** Characters kept for the number while it counts, so the width never jumps. */
  reserve?: number;
}) {
  return (
    <div id={id} className={main ? "figure figure-main" : "figure"}>
      <span className="num figure-value" style={reserve ? { minWidth: `${reserve}ch` } : undefined}>
        {value}
        {delta && (
          <span
            key={delta.key}
            className={`figure-delta figure-${delta.direction}`}
            aria-hidden="true"
          >
            {value}
          </span>
        )}
        {/* Spec 33 §3: after the count the number heats up and cools down. */}
        {delta && <EmberHeat key={`heat-${delta.key}`} />}
      </span>{" "}
      <span className="figure-label">{label}</span>
    </div>
  );
}

const lossLike = (outcome: BattleOutcome) => outcome === "defeat";

/** One tile per battle, oldest first; losses dimmed and named; the best battle framed. */
export function BattleStrip({
  battles,
  bestBattleId,
  newBattleIds,
  onOpenBattle,
  hot = true,
  referenceBattleId = bestBattleId,
}: {
  battles: Battle[];
  bestBattleId: string | null;
  /**
   * The battle the summary's "najlepsza bitwa" names (spec 30 §8 reference); on an ended
   * session the marked best battle is the highest r of its plate and may be another one.
   */
  referenceBattleId?: string | null;
  newBattleIds: readonly string[];
  onOpenBattle: (battleId: string) => void;
  /** False when another place is the screen's hot spot (the Damast spark, spec 34 §3). */
  hot?: boolean;
}) {
  const { language, tr } = useLanguage();
  const label = useTankLabel();
  // Spec 29 §6: when a battle arrives, the tiles that moved glide to their new place.
  const strip = useRef<HTMLOListElement>(null);
  useFlip(
    strip,
    battles.map((battle) => battle.arenaId).join(","),
    newBattleIds.length > 0 && !prefersReducedMotion(),
  );
  return (
    <section className="section" aria-labelledby="strip-h">
      <div className="card-head">
        <h2 id="strip-h" className="section-title">
          {tr("stripTitle")}
        </h2>
      </div>
      <ol ref={strip} className="battle-strip" aria-labelledby="strip-h">
        {battles.map((battle, index) => {
          const best = battle.arenaId === bestBattleId;
          const loss = lossLike(battle.outcome);
          const result = tr(outcomeKey(battle.outcome));
          const bestResult = tr("bestBattleResult", {
            result: result.toLocaleLowerCase(language === "pl" ? "pl-PL" : "en-GB"),
          });
          const tank = label(battle.vehicleKey, battle.tankName);
          const map = battle.mapName ?? "—";
          const fresh = newBattleIds.includes(battle.arenaId);
          const sweep = fresh && !prefersReducedMotion();
          return (
            <li
              key={battle.arenaId}
              data-flip={battle.arenaId}
              className="strip-item"
              style={{ "--stagger": cascadeIndex(index) } as CSSProperties}
            >
              <MapBackdrop
                as="button"
                mapKey={battle.mapKey}
                width={160}
                className={[
                  "tile clickable",
                  loss ? "tile-loss" : "",
                  // Spec 33 §3: the best battle of the session is the screen's one hot spot.
                  best ? "tile-best" : "",
                  best && hot ? "ember-hot" : "",
                  fresh ? "tile-new" : "",
                  sweep ? "ember-swept" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                onClick={() => onOpenBattle(battle.arenaId)}
                id={battle.arenaId === referenceBattleId ? "recap-target-best" : undefined}
                aria-label={tr("tileLabel", {
                  result: best ? bestResult : result,
                  damage: formatNumber(battle.damage, language),
                  map,
                  tank: tank.full,
                })}
              >
                {fresh && <span className="tile-flash" aria-hidden="true" />}
                {sweep && <EmberSweep />}
                <span className="tile-result">{best ? bestResult : result}</span>
                <span className="tile-body">
                  <EmberNumber
                    hot={best && hot}
                    className="num tile-damage"
                    text={formatNumber(battle.damage, language)}
                  />
                  <span className="tile-line truncate">{map}</span>
                  <span className="tile-line tile-tank truncate" title={tank.full}>
                    {tank.short}
                  </span>
                </span>
              </MapBackdrop>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function MomentCard({
  label,
  value,
  caption,
  mapKey,
  mapName,
  onClick,
}: {
  label: string;
  value: string;
  caption: string;
  mapKey?: string | null;
  mapName?: string | null;
  onClick?: () => void;
}) {
  const { tr } = useLanguage();
  const body = (
    <>
      <span className="moment-label">{label}</span>{" "}
      <span className="num moment-value">{value}</span>{" "}
      <span className="moment-caption">{caption}</span>
    </>
  );
  if (mapKey !== undefined)
    return (
      <MapBackdrop
        as={onClick ? "button" : "div"}
        mapKey={mapKey}
        width={640}
        className="card moment moment-map"
        onClick={onClick}
        label={mapKey ? tr("mapBackground", { map: mapName ?? mapKey }) : undefined}
      >
        {body}
      </MapBackdrop>
    );
  return <div className="card moment">{body}</div>;
}

/** Cards appear only for rules that have data (the backend leaves the others out). */
export function SessionMoments({
  moments,
  onOpenBattle,
}: {
  moments: SessionMoment[];
  onOpenBattle: (battleId: string) => void;
}) {
  const { language, tr } = useLanguage();
  const label = useTankLabel();
  if (moments.length === 0) return null;
  const number = (value: number | null | undefined) => formatNumber(value, language);
  return (
    <section className="section" aria-labelledby="moments-h">
      <h2 id="moments-h" className="section-title">
        {tr("momentsTitle")}
      </h2>
      <div className="moments">
        {moments.map((moment) => {
          if (moment.kind === "damage_trend")
            return (
              <MomentCard
                key="trend"
                label={tr(moment.rising ? "momentRising" : "momentFalling")}
                value={`${number(moment.from)} → ${number(moment.to)}`}
                caption={
                  moment.everyBattle
                    ? tr(moment.rising ? "momentEveryRising" : "momentEveryFalling")
                    : tr("momentThirds", { count: moment.battlesPerThird })
                }
              />
            );
          if (moment.kind === "weakest_tank") {
            const tank = label(moment.vehicleKey, moment.tankName).short;
            const value =
              moment.metric === "survival"
                ? tr("momentSurvived", {
                    survived: moment.survived ?? 0,
                    battles: moment.battles,
                  })
                : moment.metric === "damage"
                  ? tr("momentDamage", { value: number(moment.current) })
                  : moment.metric === "assist"
                    ? tr("momentAssist", { value: number(moment.current) })
                    : tr("momentWn8", { value: number(moment.current) });
            const usual =
              moment.metric === "survival"
                ? formatPercent(moment.baseline, language)
                : number(moment.baseline);
            return (
              <MomentCard
                key="weakest"
                label={tr("momentToImprove")}
                value={value}
                caption={tr(moment.metric === "survival" ? "momentUsualSurvival" : "momentUsual", {
                  tank,
                  value: usual,
                })}
                mapKey={moment.mapKey}
                mapName={moment.mapName}
              />
            );
          }
          const battle = moment.battle;
          return (
            <MomentCard
              key="best"
              label={tr("momentBest")}
              value={number(battle.damage)}
              caption={tr("momentBestCaption", {
                map: battle.mapName ?? "—",
                tank: label(battle.vehicleKey, battle.tankName).short,
              })}
              mapKey={battle.mapKey}
              mapName={battle.mapName}
              onClick={() => onOpenBattle(battle.battleId)}
            />
          );
        })}
      </div>
    </section>
  );
}
