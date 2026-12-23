/**
 * A session's battles in a row (spec 38, 2C): the result as a dot, the damage, the tank and the
 * map, oldest first. The narrower a column, the less it says: under 120 px no names, under 56 px
 * only the dot, with one line under the row about the chosen battle.
 */
import { useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent } from "react";
import { useLanguage } from "../i18n/language";
import { formatNumber } from "../lib/format";
import { outcomeKey } from "../lib/outcome";
import type { BattleOutcome } from "../types";
import { useTankLabel } from "./TankName";

export interface RowBattle {
  battleId: string;
  outcome: BattleOutcome;
  damage: number | null;
  vehicleKey: string | null;
  tankName: string | null;
  mapName: string | null;
}

export type BattleSize = "full" | "number" | "dot";
const NAMES_FROM_PX = 120;
const NUMBER_FROM_PX = 56;
/** A column this wide holds the larger number of the running session, or the usual one. */
const LARGE_FROM_PX = 96;
const USUAL_FROM_PX = 72;
/** Fewer battles keep the columns of eight, so the row does not stretch and jump. */
const MIN_COLUMNS = 8;
/** The width before the first layout: the content of a 1440 px window. */
const DEFAULT_WIDTH = 1248;

export function battleSize(column: number): BattleSize {
  return column >= NAMES_FROM_PX ? "full" : column >= NUMBER_FROM_PX ? "number" : "dot";
}

export function BattleRow({
  battles,
  best,
  zones = false,
  large = false,
  fresh = [],
  onOpen,
}: {
  battles: readonly RowBattle[];
  /** The best battle glows: the screen's one hot spot. */
  best: string | null;
  /** Under a Damast plate: each battle as wide as its zone. */
  zones?: boolean;
  large?: boolean;
  /** Battles that arrived while the screen was open. */
  fresh?: readonly string[];
  onOpen: (battleId: string) => void;
}) {
  const { language, tr } = useLanguage();
  const label = useTankLabel();
  const list = useRef<HTMLOListElement>(null);
  const [width, setWidth] = useState(DEFAULT_WIDTH);
  const [chosen, setChosen] = useState<string | null>(null);
  useLayoutEffect(() => {
    const element = list.current;
    if (!element) return;
    const measure = () => {
      if (element.clientWidth > 0) setWidth(element.clientWidth);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const columns = zones ? Math.max(1, battles.length) : Math.max(MIN_COLUMNS, battles.length);
  const column = width / columns;
  const size = battleSize(column);
  const number =
    large && column >= LARGE_FROM_PX
      ? "big big-44"
      : column >= USUAL_FROM_PX
        ? "big big-30"
        : "big big-18";
  const read =
    battles.find((battle) => battle.battleId === chosen) ??
    battles.find((battle) => battle.battleId === best) ??
    battles[battles.length - 1];

  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const target = {
      ArrowRight: index + 1,
      ArrowLeft: index - 1,
      Home: 0,
      End: battles.length - 1,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    const buttons = list.current?.querySelectorAll<HTMLButtonElement>(".battle");
    buttons?.item(Math.max(0, Math.min(battles.length - 1, target)))?.focus();
  };
  const result = (battle: RowBattle) => {
    const word = tr(outcomeKey(battle.outcome));
    if (battle.battleId !== best) return word;
    return tr("bestBattleResult", {
      result: word.toLocaleLowerCase(language === "pl" ? "pl-PL" : "en-GB"),
    });
  };
  const damage = (battle: RowBattle, className: string) => (
    <span
      className={battle.battleId === best ? `${className} glow` : className}
      data-number={battle.battleId}
    >
      {formatNumber(battle.damage, language)}
    </span>
  );
  const dot = (battle: RowBattle) => (
    <span
      className="result-dot"
      aria-hidden="true"
      data-win={battle.outcome === "victory" ? "true" : undefined}
      data-hot={battle.battleId === best ? "true" : undefined}
    />
  );
  return (
    <>
      <ol
        ref={list}
        className={zones ? "battles battles-zones" : "battles"}
        data-size={size}
        aria-label={tr("battlesOfSession")}
        style={{ "--battle-columns": columns } as CSSProperties}
      >
        {battles.map((battle, index) => {
          const tank = label(battle.vehicleKey, battle.tankName);
          const map = battle.mapName ?? "—";
          return (
            <li
              key={battle.battleId}
              className={fresh.includes(battle.battleId) ? "battle-new" : undefined}
            >
              <button
                type="button"
                className="battle"
                data-read={size === "dot" && read === battle ? "true" : undefined}
                aria-label={tr("tileLabel", {
                  result: result(battle),
                  damage: formatNumber(battle.damage, language),
                  map,
                  tank: tank.full,
                })}
                onClick={() => onOpen(battle.battleId)}
                onPointerEnter={() => setChosen(battle.battleId)}
                onFocus={() => setChosen(battle.battleId)}
                onKeyDown={(event) => onKeyDown(event, index)}
              >
                {dot(battle)}
                {size !== "dot" && damage(battle, number)}
                {size === "full" && (
                  <>
                    <span className="battle-line">{tank.short}</span>
                    <span className="battle-line label-13 quiet">{map}</span>
                  </>
                )}
              </button>
            </li>
          );
        })}
      </ol>
      {size === "dot" && read && (
        // The buttons carry the same words; a reader hears them there.
        <p className="battle-reading" aria-hidden="true">
          {dot(read)}
          {damage(read, "big big-30")}
          <span>{label(read.vehicleKey, read.tankName).short}</span>
          <span className="quiet">{read.mapName ?? "—"}</span>
        </p>
      )}
    </>
  );
}
