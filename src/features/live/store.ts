/**
 * What the screens tell the one live background (spec 38, 2B): their temperature, a new battle,
 * and that their text has a new width. A screen that has no data yet says nothing, so the
 * background keeps the last temperature instead of going out between two screens.
 */
import { createContext, useContext, useEffect } from "react";
import type { Heat, LiveShare } from "../../lib/ember";

export interface LiveTarget {
  heat: Heat | null;
  share: LiveShare;
}

export interface LiveListener {
  target(): void;
  push(): void;
  measure(): void;
}

export class LiveStore {
  private current: LiveTarget | null = null;
  private readonly listeners = new Set<LiveListener>();

  /** Null until the first screen with data. */
  get target(): LiveTarget | null {
    return this.current;
  }

  show(target: LiveTarget): void {
    const old = this.current;
    if (old && old.share === target.share && old.heat?.change === target.heat?.change) return;
    this.current = target;
    for (const listener of this.listeners) listener.target();
  }

  push(): void {
    for (const listener of this.listeners) listener.push();
  }

  measure(): void {
    for (const listener of this.listeners) listener.measure();
  }

  subscribe(listener: LiveListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}

export const LiveContext = createContext(new LiveStore());

export function useLive(): LiveStore {
  return useContext(LiveContext);
}

/** The screen's temperature; `undefined` while its data load. */
export function useLiveTemperature(heat: Heat | null | undefined, share: LiveShare): void {
  const live = useLive();
  useEffect(() => {
    if (heat !== undefined) live.show({ heat, share });
  }, [live, heat, share]);
}
