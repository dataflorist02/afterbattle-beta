/**
 * The skeleton every screen is put together from (spec 38, 2A): the title with its facts, one
 * huge number, a row of numbers, columns of facts under a line, and one filled action. All of it
 * stands on the ground itself, to the left; no cards, frames or fills.
 */
import { useEffect, useLayoutEffect } from "react";
import type { ReactNode } from "react";
import { useLive } from "../features/live/store";
import { useLanguage } from "../i18n/language";
import { errorMessage } from "../i18n/errors";
import { tempColor, type Heat } from "../lib/ember";
import { reservedChars, useCountedNumber } from "../lib/motion";
import { EmberHeat, TEMPERATURE_KEYS } from "./Ember";
import { Icon } from "./Icon";

/** A screen: its first six parts come in in a short cascade, unless it is returned to (`enter`). */
export function Screen({ children, enter = true }: { children: ReactNode; enter?: boolean }) {
  return <div className={enter ? "layout screen-enter" : "layout"}>{children}</div>;
}

export interface HeadNumber {
  key?: string;
  value: ReactNode;
  label: ReactNode;
}

const present = (item: ReactNode) => item !== null && item !== undefined && item !== false;

/** The head of a screen. The live background leaves room for its rows of numbers. */
export function ScreenHead({
  title,
  facts = [],
  hero,
  size = "hero",
  numbers = [],
  row = null,
  note = null,
  onBack,
  outline = 0,
}: {
  /** The words of the title; a string becomes the screen's heading, tabs bring their own. */
  title: ReactNode;
  /** Short facts by the title: hours, battles, the temperature. */
  facts?: readonly ReactNode[];
  hero?: HeadNumber;
  /** "live": the running session, read from another monitor. */
  size?: "hero" | "live";
  numbers?: readonly HeadNumber[];
  /** A row that writes its own numbers, in their place (the moment of a battle). */
  row?: ReactNode;
  /** One short label at the end of the row of numbers. */
  note?: ReactNode;
  /** The way back, in the left margin. */
  onBack?: () => void;
  /** While the data load: the place of the huge number and of this many numbers. */
  outline?: number;
}) {
  const { tr } = useLanguage();
  const live = useLive();
  useLayoutEffect(() => live.measure());
  return (
    <div className="head">
      <div className="head-title">
        {onBack && (
          <button type="button" className="head-back" aria-label={tr("back")} onClick={onBack}>
            <Icon name="chevron-left" />
          </button>
        )}
        {typeof title === "string" ? <h1 className="title">{title}</h1> : title}
        <div className="head-facts">
          {facts.filter(present).map((fact, index) => (
            <span key={index} data-live-text="meta">
              {fact}
            </span>
          ))}
        </div>
      </div>
      {hero && (
        <div className="hero">
          <span className={size === "live" ? "big big-live" : "big big-hero"} data-live-text="row">
            {hero.value}
          </span>
          <span className="label">{hero.label}</span>
        </div>
      )}
      {numbers.length > 0 && (
        <div className="head-numbers">
          {numbers.map((number, index) => (
            <div key={number.key ?? index} data-live-text="row">
              <span className="big big-52">{number.value}</span>
              <span className="label-13">{number.label}</span>
            </div>
          ))}
          {note && <span className="head-note label-13">{note}</span>}
        </div>
      )}
      {row}
      {outline > 0 && (
        <>
          <p className="visually-hidden" role="status">
            {tr("loading")}
          </p>
          <div className="head-outline" aria-hidden="true">
            <div className="hero">
              <span className={size === "live" ? "outline outline-live" : "outline outline-hero"} />
            </div>
            <div className="head-numbers">
              {Array.from({ length: outline }, (_, index) => (
                <span key={index} className="outline outline-number" />
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/** The note of a head without XVM data. */
export function Wn8Off({ onOpenSettings }: { onOpenSettings: () => void }) {
  const { tr } = useLanguage();
  return (
    <>
      <span>{tr("wn8Off")}</span>
      <button type="button" className="act" onClick={onOpenSettings}>
        {tr("wn8OffAction")}
      </button>
    </>
  );
}

/** The place of a head while its data load: the same height, nothing moves when they come. */
export function HeadOutline({
  title,
  size = "hero",
  onBack,
}: {
  title: ReactNode;
  size?: "hero" | "live";
  onBack?: () => void;
}) {
  return <ScreenHead title={title} size={size} onBack={onBack} outline={4} />;
}

/** What a screen says instead of its numbers: one sentence and one action (none, or an error). */
export function ScreenState({
  text,
  error = false,
  action = null,
}: {
  text: string;
  error?: boolean;
  action?: ReactNode;
}) {
  return (
    <div className="screen-state" role={error ? "alert" : undefined}>
      <p className={error ? "state-error" : undefined}>{text}</p>
      {action}
    </div>
  );
}

export function ErrorNote({ code, onRetry }: { code: string | undefined; onRetry?: () => void }) {
  const { language, tr } = useLanguage();
  return (
    <ScreenState
      error
      text={errorMessage(code, language)}
      action={
        onRetry && (
          <button type="button" className="act" onClick={onRetry}>
            {tr("retry")}
          </button>
        )
      }
    />
  );
}

export function Fact({ value, label }: { value: ReactNode; label: ReactNode }) {
  return (
    <div className="fact">
      <span className="big big-44">{value}</span>
      <span className="label-13">{label}</span>
    </div>
  );
}

/** The foot of a screen: up to four facts; on the right the one filled action, text ones above. */
export function Foot({
  facts,
  actions = null,
  children,
}: {
  facts: readonly HeadNumber[];
  /** The text actions. */
  actions?: ReactNode;
  /** The one filled action. */
  children?: ReactNode;
}) {
  return (
    <div className="foot">
      <div className="columns">
        {facts.map((fact, index) => (
          <Fact key={fact.key ?? index} value={fact.value} label={fact.label} />
        ))}
      </div>
      <div className="foot-actions">
        {actions && <div className="foot-row">{actions}</div>}
        {children && <div className="foot-row">{children}</div>}
      </div>
    </div>
  );
}

/** "cieplej niż zwykle" with a dot of its colour. */
export function Temperature({ heat }: { heat: Heat | null }) {
  const { tr } = useLanguage();
  if (!heat) return null;
  return (
    <span className="temp" data-temp={heat.temperature}>
      <span className="temp-point" aria-hidden="true" style={{ background: tempColor(heat) }} />
      {tr(TEMPERATURE_KEYS[heat.temperature])}
    </span>
  );
}

/**
 * A number that counts from its old to its new value when a battle arrived (spec 29 §6), with the
 * direction's colour as a fading layer; the width is kept for the longer text.
 */
export function CountedNumber({
  value,
  animate,
  text,
}: {
  value: number | null;
  animate: boolean;
  text: (value: number | null) => string;
}) {
  const { shown, from, direction, key } = useCountedNumber(value, animate);
  const written = text(shown);
  return (
    <span
      className="counted"
      style={direction ? { minWidth: `${reservedChars([text(from), text(value)])}ch` } : undefined}
    >
      {written}
      {direction && (
        <span key={key} className={`figure-delta figure-${direction}`} aria-hidden="true">
          {written}
        </span>
      )}
      {direction && <EmberHeat key={`heat-${key}`} />}
    </span>
  );
}

/** Esc goes back, unless something open on the screen takes it (a dialog, a list). */
export function useEscape(onEscape: () => void): void {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (
        document.querySelector(
          '[role="dialog"]:not([hidden]), [aria-haspopup][aria-expanded="true"]',
        )
      )
        return;
      onEscape();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onEscape]);
}
