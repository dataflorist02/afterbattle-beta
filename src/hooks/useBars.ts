import { useRef, useState, type KeyboardEvent } from "react";

/**
 * The bars of a chart as one stop of the Tab key: the newest bar first, then the one the focus
 * was on; the arrows, Home and End move along them. The bar under the pointer or the focus is
 * the one the chart reads out (`read`).
 */
export function useBars(ids: readonly string[]) {
  const chart = useRef<HTMLDivElement>(null);
  const [read, setRead] = useState<string | null>(null);
  const [stop, setStop] = useState<string | null>(null);
  const last = ids.length - 1;
  const kept = stop === null ? -1 : ids.indexOf(stop);
  const focusable = kept < 0 ? last : kept;
  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const target = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: last }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    const bars = chart.current?.querySelectorAll<HTMLElement>("[data-bar]");
    bars?.item(Math.max(0, Math.min(last, target))).focus();
  };
  return {
    chart,
    /** The bar to read out, if there is one. */
    read,
    leave: () => setRead(null),
    /** What a bar needs; it is a button. */
    bar: (id: string, index: number) => ({
      "data-bar": true,
      tabIndex: index === focusable ? 0 : -1,
      onPointerEnter: () => setRead(id),
      onFocus: () => {
        setStop(id);
        setRead(id);
      },
      onBlur: () => setRead(null),
      onKeyDown: (event: KeyboardEvent) => onKeyDown(event, index),
    }),
  };
}
