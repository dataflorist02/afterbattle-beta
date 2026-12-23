/**
 * Diagnostics in Settings (spec 36 A1, A2): what the window knows about the last Damast plate
 * and about the last refreshes, and what the backend measured for the last live imports. The
 * same numbers go into the copied report. Numbers and short labels only; nothing names a file,
 * a map or a tank.
 */
import type { ReactNode } from "react";
import {
  damastDiagnostics,
  type DamastDiagnostics,
  type DamastSkipReason,
} from "../features/damast/diagnostics";
import {
  liveDiagnostics,
  type LiveDiagnostics,
  type LiveReason,
} from "../features/live/diagnostics";
import { useLanguage } from "../i18n/language";
import { Facts } from "./ui";
import type { UiKey } from "../i18n/ui";
import { formatElapsed } from "../lib/format";
import { recentRefreshes, type RefreshTiming } from "../lib/refreshLog";
import type { DiagnosticImportTiming } from "../types";

const PATH_KEYS: Record<DamastDiagnostics["path"], UiKey> = {
  webgl2: "diagPathWebgl2",
  still: "diagPathStill",
};
const FORGE_KEYS: Record<DamastDiagnostics["forge"], UiKey> = {
  started: "diagForgeStarted",
  skipped: "diagForgeSkipped",
  waiting: "diagForgeWaiting",
};
const REASON_KEYS: Record<DamastSkipReason, UiKey> = {
  already_forged: "diagReasonAlreadyForged",
  reduced_motion: "diagReasonReducedMotion",
  no_webgl2: "diagReasonNoWebgl2",
  waiting_for_front: "diagReasonWaitingForFront",
};

const LIVE_REASON_KEYS: Record<LiveReason, UiKey> = {
  reduced_motion: "diagReasonReducedMotion",
  no_webgl2: "diagReasonNoWebgl2",
  context_lost: "diagReasonContextLost",
};

interface InterfaceDiagnostics {
  /** The live background under every screen (spec 38, 2B). */
  background: LiveDiagnostics | null;
  damast: DamastDiagnostics | null;
  refreshes: RefreshTiming[];
}

function interfaceDiagnostics(): InterfaceDiagnostics {
  return {
    background: liveDiagnostics(),
    damast: damastDiagnostics(),
    refreshes: recentRefreshes(),
  };
}

/** The backend's report with the window's part added; a report that is not JSON stays as is. */
export function withInterface(report: string): string {
  try {
    const parsed = JSON.parse(report) as Record<string, unknown>;
    return JSON.stringify({ ...parsed, interface: interfaceDiagnostics() }, null, 2);
  } catch {
    return report;
  }
}

function importsOf(report: string): DiagnosticImportTiming[] {
  try {
    const list = (JSON.parse(report) as { recentImports?: unknown }).recentImports;
    return Array.isArray(list) ? (list as DiagnosticImportTiming[]) : [];
  } catch {
    return [];
  }
}

function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Facts className="diagnostic-line">
      <span className="diagnostic-label">{label}</span>
      {children}
    </Facts>
  );
}

export function DiagnosticsLines({ report }: { report: string }) {
  const { language, tr } = useLanguage();
  const { background, damast, refreshes } = interfaceDiagnostics();
  const imports = importsOf(report);
  const none = <span className="diagnostic-value">{tr("diagNone")}</span>;
  const timed = (ms: number | null, label: UiKey) => (
    <span className="diagnostic-value" key={label}>
      <span className="num">{formatElapsed(ms, language)}</span> {tr(label)}
    </span>
  );
  return (
    <div className="diagnostic-lines">
      <Line label={tr("diagBackground")}>
        {background ? (
          <>
            <span className="diagnostic-value">{tr(PATH_KEYS[background.path])}</span>
            {background.reason && (
              <span className="diagnostic-value">{tr(LIVE_REASON_KEYS[background.reason])}</span>
            )}
          </>
        ) : (
          none
        )}
      </Line>
      <Line label={tr("diagDamast")}>
        {damast ? (
          <>
            <span className="diagnostic-value">{tr(PATH_KEYS[damast.path])}</span>
            <span className="diagnostic-value">{tr(FORGE_KEYS[damast.forge])}</span>
            {damast.reason && (
              <span className="diagnostic-value">{tr(REASON_KEYS[damast.reason])}</span>
            )}
          </>
        ) : (
          none
        )}
      </Line>
      {imports.length === 0 ? (
        <Line label={tr("diagImports")}>{none}</Line>
      ) : (
        imports.map((timing, index) => (
          <Line key={index} label={tr("diagImports")}>
            {timed(timing.detectedAfterMs, "diagDetected")}
            {timed(timing.readAfterMs, "diagRead")}
            {timed(timing.parseMs, "diagParse")}
            {timed(timing.storeMs, "diagStore")}
            {timed(timing.dataChangedAfterMs, "diagEvent")}
          </Line>
        ))
      )}
      {refreshes.length === 0 ? (
        <Line label={tr("diagRefresh")}>{none}</Line>
      ) : (
        refreshes.map((refresh, index) => (
          <Line key={index} label={tr("diagRefresh")}>
            {timed(refresh.snapshotMs, "diagSnapshot")}
            {timed(refresh.viewMs, "diagView")}
          </Line>
        ))
      )}
    </div>
  );
}
