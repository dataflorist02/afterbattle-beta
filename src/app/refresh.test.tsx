/**
 * Spec 36 A3: every query of every screen is asked again after `data-changed`.
 *
 * The screens come from the navigation rail (a new screen enters the test by itself) and the
 * queries from the calls the screens make to the API (a new query enters by itself). Every API
 * method must be listed here as a read (with a synthetic answer) or as an action, so a new
 * method cannot stay outside the test. A read that is not asked again fails the test unless it
 * is in EXEMPT with its reason.
 */
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "../i18n/language";
import * as fx from "../test/fixtures";

type Answer = (...args: never[]) => unknown;

/** Read queries and their synthetic answers. */
const READS: Record<string, Answer> = {
  snapshot: () => fx.snapshot(),
  battleView: () => fx.battleDetail(),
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
  vehicleHistoryOverview: () => fx.overview(),
  vehicleHistoryReport: () => fx.vehicleReport(),
  playerBaseline: () => null,
  vehicleBaseline: () => fx.vehicleBaseline(),
  vehicleTemperatures: () => [],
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

/** Methods that change something or belong to the window, not queries of battle data. */
const ACTIONS = [
  "onEvents",
  "setUpdateConsent",
  "installUpdate",
  "completeOnboarding",
  "resetOnboarding",
  "refreshExpectedValues",
  "refreshVehicleClassCatalog",
  "pickGameFolder",
  "configureLocal",
  "pause",
  "resume",
  "startImport",
  "cancelImport",
  "setXvmEnabled",
  "startSession",
  "endSession",
  "putDamastTile",
  "exportDamastCard",
  "startVehicleChallenge",
  "abandonActiveChallenge",
  "updatePreferences",
  "exportAnonymousSession",
  "deleteAllData",
];

/** Reads that need not be asked again, each with its reason. */
const EXEMPT: Record<string, string> = {
  gameImage: "a picture from the game's files by its key; battles do not change it",
  damastTile: "a tile kept under a key made of the plate's battles: new data is a new key",
  updateConsent: "the update setting, changed only by the player's own click",
  checkForUpdate: "asked once per start by design (spec 32 §5); not battle data",
  detectInstallations: "asked by the player's click on the first-run card",
};

const log: string[] = [];
const emitters: ((event: { name: string; payload?: unknown }) => void)[] = [];

vi.mock("../api", async (original) => {
  const real = (await original()) as { api: Record<string, unknown> };
  const api: Record<string, unknown> = {};
  for (const name of Object.keys(real.api)) {
    if (name === "onEvents")
      api[name] = (handler: (typeof emitters)[number]) => {
        emitters.push(handler);
        return () => {};
      };
    else
      api[name] = (...args: unknown[]) => {
        log.push(`${name}(${JSON.stringify(args).slice(1, -1)})`);
        const answer = READS[name] as ((...values: unknown[]) => unknown) | undefined;
        return Promise.resolve(answer ? answer(...args) : undefined);
      };
  }
  return { ...real, api };
});
// Damast plates are drawn by a worker; here a still plate comes at once.
vi.mock("../features/damast/engine", () => ({
  renderStill: async (_plate: unknown, width: number, height: number, output: string) =>
    output === "pixels"
      ? { id: 1, pixels: new Uint8ClampedArray(width * height * 4) }
      : { id: 1, bytes: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]).buffer },
}));

const { App } = await import("./App");
const { api: mockedApi } = await import("../api");

async function flush() {
  for (let index = 0; index < 8; index++) await act(async () => Promise.resolve());
}
async function settle() {
  await flush();
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
  await flush();
}

const name = (call: string) => call.slice(0, call.indexOf("("));
const reads = (calls: string[]) => [...new Set(calls.filter((call) => name(call) in READS))];

/** What the screen asked before the event and did not ask again after it. */
async function staleAfterEvent(before: string[]): Promise<string[]> {
  log.length = 0;
  await act(async () => {
    for (const emit of emitters) emit({ name: "data-changed" });
  });
  await settle();
  const after = new Set(log);
  return reads(before).filter((call) => !(name(call) in EXEMPT) && !after.has(call));
}

async function renderApp() {
  log.length = 0;
  emitters.length = 0;
  const view = render(
    <LanguageProvider initial="pl">
      <App />
    </LanguageProvider>,
  );
  await settle();
  return view;
}

/** The screens of the navigation rail, as the rail lists them. */
function railScreens(container: HTMLElement): string[] {
  return [...container.querySelectorAll<HTMLElement>("nav.rail button.rail-link")]
    .filter((button) => button.getAttribute("aria-disabled") !== "true")
    .map((button) => button.textContent ?? "");
}

beforeEach(() => {
  localStorage.clear();
  vi.spyOn(document, "hasFocus").mockReturnValue(true);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("every query answers data-changed (spec 36 A3)", () => {
  it("knows every API method as a read with an answer or as an action", () => {
    const methods = Object.keys(mockedApi).sort();
    const known = [...Object.keys(READS), ...ACTIONS].sort();
    expect(known).toEqual(methods);
    for (const exempt of Object.keys(EXEMPT)) expect(Object.keys(READS)).toContain(exempt);
  });

  it("asks every query of every screen of the rail again", async () => {
    const first = await renderApp();
    const screens = railScreens(first.container);
    cleanup();
    expect(screens.length).toBeGreaterThanOrEqual(6);
    const stale: Record<string, string[]> = {};
    for (const label of screens) {
      const { container } = await renderApp();
      const rail = within(container.querySelector<HTMLElement>("nav.rail")!);
      const button = rail.getByRole("button", { name: new RegExp(`^${label}`) });
      let before = [...log];
      if (button.getAttribute("aria-current") !== "page") {
        log.length = 0;
        fireEvent.click(button);
        await settle();
        before = [...log];
      }
      // A screen that asks nothing would pass for the wrong reason.
      expect(reads(before).length, label).toBeGreaterThan(0);
      const missing = await staleAfterEvent(before);
      if (missing.length > 0) stale[label] = missing;
      cleanup();
    }
    expect(stale).toEqual({});
    // Seven renders of the whole app: slow when the whole suite runs at once.
  }, 30_000);

  it("asks the queries of the screens behind a click again: Battle, History's sessions", async () => {
    const stale: Record<string, string[]> = {};
    // Battle, opened from a tile of the Session screen.
    let view = await renderApp();
    let rail = within(view.container.querySelector<HTMLElement>("nav.rail")!);
    fireEvent.click(rail.getByRole("button", { name: /^Sesja/ }));
    await settle();
    log.length = 0;
    fireEvent.click(view.container.querySelector<HTMLElement>(".battle-strip button")!);
    await settle();
    expect(reads(log).map(name)).toContain("battleView");
    let missing = await staleAfterEvent([...log]);
    if (missing.length > 0) stale.battle = missing;
    cleanup();

    // History's Sessions tab.
    view = await renderApp();
    rail = within(view.container.querySelector<HTMLElement>("nav.rail")!);
    fireEvent.click(rail.getByRole("button", { name: /^Historia/ }));
    await settle();
    log.length = 0;
    fireEvent.click(screen.getByRole("radio", { name: "Sesje" }));
    await settle();
    expect(reads(log).map(name)).toContain("damastSessions");
    missing = await staleAfterEvent([...log]);
    if (missing.length > 0) stale.sessions = missing;

    expect(stale).toEqual({});
  }, 30_000);
});
