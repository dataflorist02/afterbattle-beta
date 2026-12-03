/**
 * How long the window takes to show changed data (spec 36 A2): from the backend's event to the
 * new snapshot and to the last query the open screen repeats for it. Kept in memory, the last
 * five; shown in Diagnostics next to the backend's import stages. Numbers only.
 */
export interface RefreshTiming {
  /** From the event to the new snapshot. */
  snapshotMs: number | null;
  /** From the event to the last repeated query of the open screen; null while one runs. */
  viewMs: number | null;
}

export const REFRESHES_KEPT = 5;

interface Entry extends RefreshTiming {
  eventAt: number;
  pending: number;
}

let entries: Entry[] = [];

const now = () => (typeof performance === "undefined" ? Date.now() : performance.now());

/** The backend reported changed data. */
export function noteDataChanged(at: number = now()): void {
  entries = [{ eventAt: at, snapshotMs: null, viewMs: null, pending: 0 }, ...entries].slice(
    0,
    REFRESHES_KEPT,
  );
}

/** The new snapshot is in (the first one after the event counts). */
export function noteSnapshot(at: number = now()): void {
  const entry = entries[0];
  if (!entry || entry.snapshotMs !== null) return;
  entry.snapshotMs = Math.max(0, Math.round(at - entry.eventAt));
}

/**
 * A screen repeats a query for the new data. Returns the function to call when the answer is
 * in; the refresh is shown when its last query has answered.
 */
export function beginRefreshQuery(): (at?: number) => void {
  const entry = entries[0];
  if (!entry) return () => {};
  entry.pending += 1;
  entry.viewMs = null;
  let open = true;
  return (at: number = now()) => {
    if (!open) return;
    open = false;
    entry.pending -= 1;
    if (entry.pending === 0) entry.viewMs = Math.max(0, Math.round(at - entry.eventAt));
  };
}

/** The last refreshes, the newest first. */
export function recentRefreshes(): RefreshTiming[] {
  return entries.map(({ snapshotMs, viewMs }) => ({ snapshotMs, viewMs }));
}

export function resetRefreshLog(): void {
  entries = [];
}
