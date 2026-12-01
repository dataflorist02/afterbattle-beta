/**
 * The tank filter (spec 35 D17): an ARIA 1.2 combobox with a list popup. Typing narrows the list
 * (without regard to case or diacritics), the arrows move through it, Enter chooses, Esc closes
 * and gives back the current choice; the tanks played last are on top. Used in History (with
 * "Wszystkie" first) and on Tanks.
 */
import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent } from "react";
import { useLanguage } from "../i18n/language";
import { prefersReducedMotion } from "../lib/motion";
import { Icon } from "./Icon";
import { useTankLabel } from "./TankName";

export interface TankChoice {
  vehicleId: number;
  vehicleKey: string | null;
  tankName: string | null;
  lastBattleAt: number | null;
}

interface Option {
  id: number | null;
  name: string;
}

/** Lower case without diacritics: "Löwe" and "lowe" match, so do "Łoś" and "los". */
export function foldName(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/ł/g, "l")
    .replace(/Ł/g, "L")
    .toLowerCase()
    .trim();
}

/** Space between the field and its list (CSS margin of the list). */
const LIST_GAP = 4;
const LIST_MAX = 320;
/** Spec 35 D13: room kept between the list and the window's edges. */
const SAFE_EDGE = 16;

/**
 * Where the list opens: under the field while it fits whole, otherwise on the side with more
 * room, never closer than 16 px to the window's edge.
 */
export function fitList(
  field: { top: number; bottom: number },
  viewHeight: number,
): { side: "below" | "above"; maxHeight: number } {
  const below = viewHeight - SAFE_EDGE - LIST_GAP - field.bottom;
  const above = field.top - LIST_GAP - SAFE_EDGE;
  if (below >= LIST_MAX || below >= above)
    return { side: "below", maxHeight: Math.max(0, Math.min(LIST_MAX, below)) };
  return { side: "above", maxHeight: Math.min(LIST_MAX, above) };
}

export function TankCombobox({
  label,
  tanks,
  value,
  onChange,
  allLabel,
}: {
  label: string;
  tanks: readonly TankChoice[];
  value: number | null;
  onChange: (vehicleId: number | null) => void;
  /** The first option, for no filter (History). */
  allLabel?: string;
}) {
  const { tr } = useLanguage();
  const tankLabel = useTankLabel();
  const id = useId();
  const listId = `${id}-list`;
  const input = useRef<HTMLInputElement>(null);
  const options = useMemo<Option[]>(() => {
    const sorted = [...tanks].sort(
      (a, b) => (b.lastBattleAt ?? -Infinity) - (a.lastBattleAt ?? -Infinity),
    );
    return [
      ...(allLabel ? [{ id: null, name: allLabel }] : []),
      ...sorted.map((tank) => ({
        id: tank.vehicleId,
        name: tankLabel(tank.vehicleKey, tank.tankName).full,
      })),
    ];
  }, [tanks, allLabel, tankLabel]);
  const chosen = options.find((option) => option.id === value);
  const chosenName = chosen && (chosen.id !== null || value === null) ? chosen.name : "";
  const [open, setOpen] = useState(false);
  // null: the text is the current choice, the whole list shows.
  const [query, setQuery] = useState<string | null>(null);
  const [active, setActive] = useState(-1);
  const [fit, setFit] = useState<{ side: "below" | "above"; maxHeight: number }>({
    side: "below",
    maxHeight: LIST_MAX,
  });
  useLayoutEffect(() => {
    if (!open || !input.current) return;
    const rect = input.current.getBoundingClientRect();
    if (rect.height > 0) setFit(fitList(rect, window.innerHeight));
  }, [open]);
  const shown = useMemo(() => {
    if (query === null) return options;
    const folded = foldName(query);
    return options.filter((option) => option.id !== null && foldName(option.name).includes(folded));
  }, [options, query]);

  const openList = (start: number) => {
    setOpen(true);
    setActive(start);
  };
  const close = () => {
    setOpen(false);
    setQuery(null);
    setActive(-1);
  };
  const choose = (option: Option | undefined) => {
    if (!option) return;
    close();
    if (option.id !== value) onChange(option.id);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const last = shown.length - 1;
    const current = shown.findIndex((option) => option.id === value);
    const moves: Record<string, () => void> = {
      ArrowDown: () =>
        open ? setActive(Math.min(last, active + 1)) : openList(Math.max(0, current)),
      ArrowUp: () => (open ? setActive(Math.max(0, active - 1)) : openList(Math.max(0, current))),
      Home: () => open && setActive(0),
      End: () => open && setActive(last),
      Enter: () => open && choose(shown[active]),
      Escape: () => close(),
    };
    const move = moves[event.key];
    if (!move || ((event.key === "Home" || event.key === "End") && !open)) return;
    event.preventDefault();
    move();
  };
  const optionId = (index: number) => `${id}-option-${index}`;
  return (
    <div className="combobox">
      <label className="field" htmlFor={`${id}-input`}>
        {label}
      </label>
      <div className="combobox-box">
        <input
          ref={input}
          id={`${id}-input`}
          className="combobox-input"
          type="text"
          role="combobox"
          autoComplete="off"
          spellCheck={false}
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-autocomplete="list"
          aria-controls={open ? listId : undefined}
          aria-activedescendant={
            open && active >= 0 && shown[active] ? optionId(active) : undefined
          }
          value={query ?? chosenName}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onKeyDown={onKeyDown}
          onBlur={close}
          onClick={() =>
            open
              ? close()
              : openList(
                  Math.max(
                    0,
                    shown.findIndex((o) => o.id === value),
                  ),
                )
          }
        />
        <span className="combobox-sign" aria-hidden="true">
          <Icon name="chevron-down" />
        </span>
      </div>
      {/* Spec 35 D18: one element, shown and hidden on a transition that can turn back. */}
      <ul
        hidden={!open}
        id={listId}
        role="listbox"
        aria-label={label}
        className={prefersReducedMotion() ? "combobox-list" : "combobox-list popup-motion"}
        data-side={fit.side}
        // Spec 35 D10: the list grows from the field; D13: it stays 16 px off the window edge.
        style={
          {
            "--popup-origin": fit.side === "below" ? "50% 0" : "50% 100%",
            maxHeight: `${fit.maxHeight}px`,
          } as CSSProperties
        }
      >
        {shown.map((option, index) => (
          <li
            key={option.id ?? "all"}
            id={optionId(index)}
            role="option"
            aria-selected={index === active}
            data-chosen={option.id === value ? "true" : undefined}
            className="combobox-option"
            // Keeps the focus in the field, so its blur does not close the list first.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => choose(option)}
          >
            {option.name}
          </li>
        ))}
        {shown.length === 0 && (
          <li role="presentation" className="combobox-empty">
            {tr("comboNoTank")}
          </li>
        )}
      </ul>
    </div>
  );
}
