/**
 * A list to choose from by typing (spec 35 D17): an ARIA 1.2 combobox with a list popup. Typing
 * narrows the list (without regard to case or diacritics), the arrows move through it, Enter
 * chooses, Esc closes and gives back the current choice. The tank and the map of History and the
 * tank of Tanks are this one component.
 */
import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent, ReactNode } from "react";
import { prefersReducedMotion } from "../lib/motion";
import { Icon } from "./Icon";

export interface Option<T extends string | number> {
  /** Null: no choice, the first option of a filter. */
  id: T | null;
  name: string;
  /** Quiet words on the right, not searched. */
  note?: string;
  /** A small picture before the name; drawn only while the list is open. */
  icon?: () => ReactNode;
}

export type ComboboxLook = "field" | "filter" | "title";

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

export function Combobox<T extends string | number>({
  label,
  options,
  value,
  onChange,
  none,
  search,
  look = "field",
}: {
  label: string;
  options: readonly Option<T>[];
  value: T | null;
  onChange: (id: T | null) => void;
  /** Said when no option matches. */
  none: string;
  /** What the empty field asks for. */
  search?: string;
  /** "filter": the label and the choice in one line, without a box; "title": of a screen. */
  look?: ComboboxLook;
}) {
  const id = useId();
  const listId = `${id}-list`;
  const input = useRef<HTMLInputElement>(null);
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
  const choose = (option: Option<T> | undefined) => {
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
    <div className={look === "field" ? "combobox" : `combobox combobox-${look}`}>
      <label
        className={look === "title" ? "field visually-hidden" : "field"}
        htmlFor={`${id}-input`}
      >
        {label}
      </label>
      <div className="combobox-box">
        <input
          ref={input}
          id={`${id}-input`}
          className={look === "title" ? "combobox-input title" : "combobox-input"}
          title={look === "title" ? chosenName : undefined}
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
          placeholder={search}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onKeyDown={onKeyDown}
          onBlur={close}
          onClick={(event) => {
            if (open) return close();
            // The first letter typed replaces the choice.
            event.currentTarget.select();
            openList(
              Math.max(
                0,
                shown.findIndex((option) => option.id === value),
              ),
            );
          }}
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
            <span className="combobox-name">
              {open && option.icon && <span aria-hidden="true">{option.icon()}</span>}
              <span>{option.name}</span>
            </span>
            {option.note && <span className="combobox-note"> {option.note}</span>}
          </li>
        ))}
        {shown.length === 0 && (
          <li role="presentation" className="combobox-empty">
            {none}
          </li>
        )}
      </ul>
    </div>
  );
}
