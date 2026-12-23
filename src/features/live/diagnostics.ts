/** What Diagnostics says about the live background (spec 38, 2B). Kept in memory only. */
export type LivePath = "webgl2" | "still";
export type LiveReason = "reduced_motion" | "no_webgl2" | "context_lost";

export interface LiveDiagnostics {
  path: LivePath;
  reason: LiveReason | null;
}

let last: LiveDiagnostics | null = null;

export function noteLive(next: LiveDiagnostics): void {
  last = next;
}

export function liveDiagnostics(): LiveDiagnostics | null {
  return last;
}

export function resetLiveDiagnostics(): void {
  last = null;
}
