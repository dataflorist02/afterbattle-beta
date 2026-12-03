/**
 * What Diagnostics says about the last Damast plate drawn on screen (spec 36 A1): the rendering
 * path, whether forging started, and why it was skipped. Kept in memory only.
 */
export type DamastForge = "started" | "skipped" | "waiting";
export type DamastSkipReason =
  /** The plate already has its tile: it was forged before. */
  | "already_forged"
  | "reduced_motion"
  /** No hardware WebGL2: the worker draws a still plate. */
  | "no_webgl2"
  /** The window is in the background: forging starts when it comes to the front. */
  | "waiting_for_front";

export interface DamastDiagnostics {
  path: "webgl2" | "still";
  forge: DamastForge;
  reason: DamastSkipReason | null;
}

let last: DamastDiagnostics | null = null;

export function noteDamast(next: DamastDiagnostics): void {
  last = next;
}

/** The last plate's line, or null when no plate was drawn in this run. */
export function damastDiagnostics(): DamastDiagnostics | null {
  return last;
}

export function resetDamastDiagnostics(): void {
  last = null;
}
