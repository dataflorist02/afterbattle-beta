/**
 * The backend for screen tests: every read of the API with a synthetic answer. A test replaces
 * `../api` with it (`vi.mock("../api", async (original) => mockApi(await original()))`), changes
 * single answers with `answer`, and sends the backend's events with `emit`.
 */
import * as fx from "./fixtures";

type Answer = (...args: never[]) => unknown;
type Event = { name: string; payload?: unknown };

/** Read queries and their synthetic answers. */
export const READS: Record<string, Answer> = {
  snapshot: () => fx.snapshot(),
  battleView: () => fx.battleDetail(),
  battleTimeline: () => fx.battleTimeline(),
  stateOdds: () => fx.stateOdds(),
  moe: () => fx.moe(),
  moeVehicle: () => fx.moeBattles(),
  moeSession: () => null,
  moeBattle: () => null,
  weeklyReport: () => fx.weeklyReport(),
  referenceTables: () => fx.referenceTables(),
  updateConsent: () => "off",
  checkForUpdate: () => null,
  sessionStory: () => fx.sessionStory(),
  recap: () => fx.sessionRecap(),
  mapRecord: () => fx.mapRecord(),
  vehicleNames: () => ({ language: null, names: {} }),
  gameImage: () => new ArrayBuffer(0),
  diagnostics: () => "{}",
  expectedValuesStatus: () => null,
  vehicleClassCatalogStatus: () => ({ vehicleCount: 1270, sourceVersion: "2.0" }),
  detectInstallations: () => [],
  sessionSummary: () => fx.summary(),
  battleHistory: () => fx.historyPage(),
  recentTotals: () => fx.recentTotals(),
  historyTotals: () => fx.historyTotals(),
  bladeYears: () => [],
  yearBlade: ((year: number) => fx.yearBlade(year)) as Answer,
  exportYearBlade: () => true,
  vehicleHistoryOverview: () => fx.overview(),
  vehicleHistoryReport: () => fx.vehicleReport(),
  playerBaseline: () => null,
  vehicleBaseline: () => fx.vehicleBaseline(),
  vehicleTemperatures: () => [],
  vehicleForm: () => fx.vehicleForm(),
  damastSession: ((id: string) => fx.damastSession(id)) as Answer,
  damastSessions: () => fx.damastPage(fx.damastSessions(2)),
  damastTile: () => new Uint8Array([0xff, 0xd8, 0xff, 0xd9]).buffer,
  sessionBaselineComparison: () => fx.comparison(),
  performanceTrends: () => fx.trends(),
  challengeSuggestions: () => ({ suggestions: [], unavailableReason: null }),
  activeChallenge: () => null,
  challengeHistory: () => ({ items: [], nextOffset: null }),
  attemptsConversionSession: () => fx.attemptsReport(),
  attemptsConversionRecent: () => fx.attemptsReport(),
};

const changed: Record<string, Answer> = {};
const listeners = new Set<(event: Event) => void>();
/** Every call since the last reset: the method and its arguments. */
export const calls: [string, unknown[]][] = [];

/** One method answers with `value` (a function gets the arguments) until the reset. */
export function answer(name: string, value: unknown): void {
  changed[name] = typeof value === "function" ? (value as Answer) : () => value;
}

export function emit(event: Event): void {
  for (const listener of [...listeners]) listener(event);
}

export function resetBackend(): void {
  for (const name of Object.keys(changed)) delete changed[name];
  calls.length = 0;
  listeners.clear();
}

export function mockApi<T extends { api: object }>(real: T): T {
  const api: Record<string, unknown> = {};
  for (const name of Object.keys(real.api))
    api[name] =
      name === "onEvents"
        ? (listener: (event: Event) => void) => {
            listeners.add(listener);
            return () => listeners.delete(listener);
          }
        : (...args: unknown[]) => {
            calls.push([name, args]);
            const reply = (changed[name] ?? READS[name]) as
              ((...values: unknown[]) => unknown) | undefined;
            return Promise.resolve().then(() => reply?.(...args));
          };
  return { ...real, api } as T;
}
