import { readFileSync } from "node:fs";
import { StrictMode } from "react";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "../i18n/language";
import { sessionSentences } from "../lib/recap/session";
import * as fx from "../test/fixtures";
import { plain } from "../test/text";
import type { Language } from "../types";
import { FULL_HEAT_PERCENT, STEEL_HOT_PERCENT, USUAL_PERCENT } from "../lib/ember";
import { CARD_HEIGHT, CARD_WIDTH } from "../features/damast/card";
import {
  DAMAGE_WEIGHT,
  DAMAST_REFERENCE_BATTLES,
  MIN_TIER_BATTLES,
  WN8_WEIGHT,
} from "../features/damast/stats";
import { MIN_BASELINE_BATTLES, MIN_SESSION_BATTLES } from "../lib/sessionReference";

const mocks = vi.hoisted(() => ({
  snapshot: vi.fn(),
  sessionSummary: vi.fn(),
  sessionBaselineComparison: vi.fn(),
  battleView: vi.fn(),
  battleTimeline: vi.fn(),
  moe: vi.fn(),
  moeVehicle: vi.fn(),
  moeSession: vi.fn(),
  moeBattle: vi.fn(),
  stateOdds: vi.fn(),
  vehicleHistoryOverview: vi.fn(),
  recentTotals: vi.fn(),
  historyTotals: vi.fn(),
  bladeYears: vi.fn(),
  vehicleBaseline: vi.fn(),
  vehicleTemperatures: vi.fn(),
  vehicleForm: vi.fn(),
  vehicleHistoryReport: vi.fn(),
  performanceTrends: vi.fn(),
  battleHistory: vi.fn(),
  challengeSuggestions: vi.fn(),
  challengeHistory: vi.fn(),
  abandonActiveChallenge: vi.fn(),
  vehicleClassCatalogStatus: vi.fn(),
  diagnostics: vi.fn(),
  deleteAllData: vi.fn(),
  gameImage: vi.fn(),
  vehicleNames: vi.fn(),
  sessionStory: vi.fn(),
  recap: vi.fn(),
  mapRecord: vi.fn(),
  weeklyReport: vi.fn(),
  endSession: vi.fn(),
  startSession: vi.fn(),
  cancelImport: vi.fn(),
  detectInstallations: vi.fn(),
  pickGameFolder: vi.fn(),
  configureLocal: vi.fn(),
  pause: vi.fn(),
  resume: vi.fn(),
  startImport: vi.fn(),
  setXvmEnabled: vi.fn(),
  refreshExpectedValues: vi.fn(),
  updatePreferences: vi.fn(),
  referenceTables: vi.fn(),
  updateConsent: vi.fn(),
  setUpdateConsent: vi.fn(),
  checkForUpdate: vi.fn(),
  installUpdate: vi.fn(),
  startVehicleChallenge: vi.fn(),
  damastSession: vi.fn(),
  damastSessions: vi.fn(),
  damastTile: vi.fn(),
  putDamastTile: vi.fn(),
  exportDamastCard: vi.fn(),
  attemptsConversionSession: vi.fn(),
  attemptsConversionRecent: vi.fn(() => new Promise(() => {})),
  onEvents: vi.fn<(handler: (event: { name: string; payload?: unknown }) => void) => () => void>(
    () => () => {},
  ),
}));
vi.mock("../api", () => ({ api: mocks }));
// Damast plates are drawn by a worker; on screen tests a still plate comes at once.
const damastEngine = vi.hoisted(() => ({
  renderStill: vi.fn(async (_plate: unknown, width: number, height: number, output: string) =>
    output === "pixels"
      ? { id: 1, pixels: new Uint8ClampedArray(width * height * 4) }
      : { id: 1, bytes: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]).buffer },
  ),
}));
vi.mock("../features/damast/engine", () => damastEngine);

const { App } = await import("./App");
const { damastStats } = await import("../features/damast/stats");

function setDefaults() {
  mocks.snapshot.mockResolvedValue(fx.snapshot());
  mocks.sessionSummary.mockResolvedValue(fx.summary());
  mocks.sessionBaselineComparison.mockResolvedValue(fx.comparison());
  mocks.battleView.mockResolvedValue(fx.battleDetail());
  mocks.battleTimeline.mockResolvedValue(fx.battleTimeline());
  mocks.stateOdds.mockResolvedValue(fx.stateOdds());
  mocks.moe.mockResolvedValue(fx.moe());
  mocks.moeVehicle.mockResolvedValue(fx.moeBattles());
  mocks.moeSession.mockResolvedValue(null);
  mocks.moeBattle.mockResolvedValue(null);
  mocks.vehicleHistoryOverview.mockResolvedValue(fx.overview());
  mocks.recentTotals.mockResolvedValue(fx.recentTotals());
  mocks.historyTotals.mockResolvedValue(fx.historyTotals());
  mocks.bladeYears.mockResolvedValue([]);
  mocks.vehicleBaseline.mockResolvedValue(fx.vehicleBaseline());
  mocks.vehicleTemperatures.mockResolvedValue([]);
  mocks.vehicleForm.mockResolvedValue(fx.vehicleForm());
  mocks.vehicleHistoryReport.mockResolvedValue(fx.vehicleReport());
  mocks.performanceTrends.mockResolvedValue(fx.trends());
  mocks.battleHistory.mockResolvedValue(fx.historyPage());
  mocks.challengeSuggestions.mockResolvedValue({ suggestions: [], unavailableReason: null });
  mocks.challengeHistory.mockResolvedValue({ items: [], nextOffset: null });
  mocks.vehicleClassCatalogStatus.mockResolvedValue({ vehicleCount: 1270, sourceVersion: "2.0" });
  mocks.diagnostics.mockResolvedValue("{}");
  mocks.deleteAllData.mockResolvedValue(undefined);
  mocks.gameImage.mockResolvedValue(new ArrayBuffer(0));
  mocks.vehicleNames.mockResolvedValue({ language: null, names: {} });
  mocks.sessionStory.mockResolvedValue(fx.sessionStory());
  mocks.recap.mockResolvedValue(fx.sessionRecap());
  mocks.mapRecord.mockResolvedValue(fx.mapRecord());
  mocks.weeklyReport.mockResolvedValue(fx.weeklyReport());
  mocks.abandonActiveChallenge.mockResolvedValue({});
  mocks.detectInstallations.mockResolvedValue([]);
  mocks.pickGameFolder.mockResolvedValue(null);
  mocks.configureLocal.mockResolvedValue(fx.snapshot().sourceStatus);
  for (const action of [
    mocks.pause,
    mocks.resume,
    mocks.startImport,
    mocks.setXvmEnabled,
    mocks.refreshExpectedValues,
    mocks.updatePreferences,
  ])
    action.mockResolvedValue(undefined);
  mocks.referenceTables.mockResolvedValue(fx.referenceTables());
  mocks.updateConsent.mockResolvedValue("off");
  mocks.setUpdateConsent.mockImplementation((enabled: boolean) =>
    Promise.resolve(enabled ? "on" : "off"),
  );
  mocks.checkForUpdate.mockResolvedValue(null);
  mocks.installUpdate.mockResolvedValue(undefined);
  mocks.damastSession.mockImplementation((id: string) => Promise.resolve(fx.damastSession(id)));
  mocks.damastSessions.mockResolvedValue(fx.damastPage(fx.damastSessions(2)));
  mocks.attemptsConversionSession.mockResolvedValue(fx.attemptsReport());
  // Plates already forged: their tiles come from the cache.
  mocks.damastTile.mockResolvedValue(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]).buffer);
  mocks.putDamastTile.mockResolvedValue(undefined);
  mocks.exportDamastCard.mockResolvedValue(true);
}

/** A battle tile or row by its tank; summary references ("Fakt F7: … Alpha") are not battles. */
const BATTLE_BUTTON = /^(?!Fakt ).*(Alpha|Bravo)/;
/** Spec 35 §4d, spec 36 B6: the Session title is the session's day, nothing else. */
const SESSION_TITLE =
  /^(Dzisiejsza sesja|Wczorajsza sesja|Przedwczorajsza sesja|Sesja z\s\d+\s\p{L}+(\s\d{4})?)$/u;

async function flush() {
  for (let index = 0; index < 6; index++) await act(async () => Promise.resolve());
}

async function renderApp(language: Language = "pl", strict = false) {
  const app = (
    <LanguageProvider initial={language}>
      <App />
    </LanguageProvider>
  );
  const view = render(strict ? <StrictMode>{app}</StrictMode> : app);
  await flush();
  return view;
}

/** One animation frame (and the microtasks after it) inside act. */
async function frame() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
  await flush();
}

/** History opens on Sessions (spec 38, stage 3); these tests look at Battles. */
async function showBattles() {
  fireEvent.click(screen.getByRole("tab", { name: "Bitwy" }));
  await flush();
}
async function pickValley() {
  fireEvent.click(screen.getByRole("combobox", { name: "Mapa" }));
  fireEvent.click(
    within(screen.getByRole("listbox", { name: "Mapa" })).getByRole("option", {
      name: "Test Valley",
    }),
  );
  await flush();
}

async function go(label: string) {
  fireEvent.click(screen.getByRole("button", { name: label }));
  await flush();
  await frame();
}

/** A view of Settings (its title is the views). */
async function openTab(name: string) {
  fireEvent.click(screen.getByRole("tab", { name }));
  await flush();
}

function expectNoCodes(container: HTMLElement) {
  expect(container.textContent ?? "").not.toMatch(/\b[a-z]+_[a-z_]+\b/);
}

beforeEach(() => {
  vi.clearAllMocks();
  // A test that chose an address form or opened a summary must not leak it into the next one.
  localStorage.removeItem("afterbattle-address");
  localStorage.removeItem("afterbattle-recap-expanded");
  setDefaults();
});
afterEach(cleanup);

describe("navigation and footer", () => {
  it("shows the app icon at the top of the rail, not a letter (spec 29 §4)", async () => {
    const { container } = await renderApp();
    const logo = container.querySelector(".rail-logo")!;
    expect(logo).toHaveAttribute("aria-hidden", "true");
    expect(logo.textContent).toBe("");
    const icon = logo.querySelector("svg")!;
    expect(icon).toHaveAttribute("width", "40");
    expect(icon.querySelector("radialGradient")).not.toBeNull();
  });

  // Spec 32 §4: Overview is the first destination (was: six, Session first).
  it("shows the seven destinations with Maps greyed out in the private build", async () => {
    await renderApp();
    const nav = screen.getByRole("navigation", { name: "Główna nawigacja" });
    const names = within(nav)
      .getAllByRole("button")
      .map((button) => button.textContent?.trim());
    expect(names).toHaveLength(7);
    expect(names[0]).toContain("Przegląd");
    expect(names[1]).toContain("Sesja");
    expect(names.some((name) => name?.startsWith("Mapy"))).toBe(true);
    const maps = within(nav).getByRole("button", { name: /Mapy/ });
    expect(maps).toHaveAttribute("aria-disabled", "true");
    expect(within(nav).getByRole("button", { name: "Sesja" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("has no footer: the versions stand in Settings only (spec 38, 2A)", async () => {
    await renderApp();
    expect(screen.queryByRole("contentinfo")).toBeNull();
    expect(screen.queryByText(/2026-11-11/)).toBeNull();
  });
});

describe("Session screen", () => {
  // Spec 35 P1: no fact badges any more; each sentence keeps its fact ids in data-facts.
  // The tests of the session's summary card (spec 30 §8, spec 31 §3) left with the card: see
  // "rc.5: no summary cards on Session and Battle". The templates keep their own tests in
  // src/lib/recap.

  // Spec 33 §4 moved the sentence from the Session screen to "Jak to działa" (was: on Session).
  it("states the inactivity limit from the settings (U5), in 'Jak to działa'", async () => {
    await renderApp();
    expect(screen.queryByText(/Sesja kończy się sama po 60 min/u)).not.toBeInTheDocument();
    await go("Ustawienia");
    await openTab("O aplikacji");
    fireEvent.click(screen.getByRole("button", { name: "Które bitwy się liczą" }));
    expect(screen.getByText(/kończy sama po 60 min bez bitwy/u)).toBeVisible();
  });

  it("is empty without a session and asks for the folder before the first run", async () => {
    mocks.snapshot.mockResolvedValue(fx.snapshot({ activeSession: null, recentSessions: [] }));
    await renderApp();
    // Spec 32 §4.1: without a session the app opens Overview; Session keeps its empty state.
    await go("Sesja");
    expect(screen.getByText(/^Zagraj bitwę losową, a wyniki sesji/)).toBeInTheDocument();
    cleanup();
    mocks.snapshot.mockResolvedValue(fx.snapshot({ configured: false }));
    await renderApp();
    // RC-Start (fixup after STOP 2): the first start is the welcome card.
    expect(screen.getByRole("heading", { name: "Witaj w Afterbattle" })).toBeInTheDocument();
  });

  it("never asks how to address the player: no text on screen uses the answer (spec 37 p. 4)", async () => {
    const asks = () => screen.queryByText(/Jak się do Ciebie zwracać|How should the Polish/u);
    mocks.snapshot.mockResolvedValue(fx.snapshot({ configured: false }));
    await renderApp();
    expect(asks()).toBeNull();
    expect(screen.queryByRole("radiogroup")).not.toBeInTheDocument();
    cleanup();
    mocks.snapshot.mockResolvedValue(fx.snapshot());
    // A stored answer stays as it is.
    localStorage.setItem("afterbattle-address", "feminine");
    await renderApp();
    await go("Ustawienia");
    expect(asks()).toBeNull();
    expect(localStorage.getItem("afterbattle-address")).toBe("feminine");
  });
});

describe("vehicle names (E5-ui §2)", () => {
  const names = {
    language: "pl",
    names: {
      "synth-s01_alpha": { name: "Synthetic Alpha Mk. II Long Name", shortName: "Alpha II" },
      "synth-s01_tank": { name: "Synthetic Alpha Mk. II Long Name", shortName: "Alpha II" },
    },
  };

  it("shows the game's short name in lists and the full name in the title and the header", async () => {
    mocks.vehicleNames.mockResolvedValue(names);
    await renderApp();
    expect(mocks.vehicleNames).toHaveBeenCalledWith("pl");
    const battles = screen.getByRole("list", { name: "Bitwy sesji" });
    expect(within(battles).getAllByText("Alpha II").length).toBeGreaterThan(0);
    // The button of a battle says the whole name.
    expect(
      within(battles).getAllByRole("button", { name: /Synthetic Alpha Mk\. II Long Name$/ }).length,
    ).toBeGreaterThan(0);
    await go("Czołgi");
    const title = screen.getByRole("combobox", { name: "Czołg" });
    expect(title).toHaveValue("Synthetic Alpha Mk. II Long Name");
    expect(title).toHaveAttribute("title", "Synthetic Alpha Mk. II Long Name");
    expect(screen.getByRole("button", { name: "Wszystkie bitwy na Alpha II" })).toBeInTheDocument();
  });

  it("asks again in the other language and falls back to the readable code", async () => {
    mocks.vehicleNames.mockResolvedValue({ language: null, names: {} });
    mocks.vehicleHistoryOverview.mockResolvedValue({
      unidentifiedBattleCount: 0,
      vehicles: [
        {
          ...fx.overview().vehicles[0],
          vehicleKey: "synth-sx9_vz_60s_test",
          tankName: "synth-SX9_Vz_60S_Test",
        },
      ],
    });
    await renderApp("en");
    expect(mocks.vehicleNames).toHaveBeenCalledWith("en");
    await go("Tanks");
    expect(screen.getByRole("combobox", { name: "Tank" })).toHaveValue("Vz 60S Test");
    expect(document.body.textContent).not.toMatch(/synth-SX9/);
  });

  it("are never sent anywhere but the window: the request carries only the language", async () => {
    mocks.vehicleNames.mockResolvedValue(names);
    await renderApp();
    for (const [name, mock] of Object.entries(mocks)) {
      if (name === "vehicleNames" || typeof mock !== "function" || !("mock" in mock)) continue;
      expect(JSON.stringify(mock.mock.calls), name).not.toMatch(/Synthetic Alpha|Alpha II/);
    }
  });
});

// The tags' rule moved to "rc.5: no more 'Otwórz'" (spec 36 B7: one best map, the lowest damage).

/**
 * jsdom has no layout: rows are laid out here every 60 px from y = 200 (E8-ui-fix wave). Other
 * elements keep the empty rectangle.
 */
function layOutRows(windowHeight: number) {
  const original = Element.prototype.getBoundingClientRect;
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const rows = Array.from(document.querySelectorAll(".hrow-list > li"));
    const index = rows.indexOf(this);
    if (index < 0) return original.call(this);
    const top = 200 + index * 60;
    return {
      top,
      bottom: top + 56,
      height: 56,
      left: 0,
      right: 0,
      width: 0,
      x: 0,
      y: top,
    } as DOMRect;
  });
  vi.stubGlobal("innerHeight", windowHeight);
}

/**
 * Live refresh (spec 29 §2): one backend event refreshes the page that is open, keeps its data
 * on screen until the new data arrives, and keeps the chosen tank, filters and scroll.
 */
describe("live refresh after a backend event (spec 29 §2)", () => {
  type Handler = (event: { name: string; payload?: unknown }) => void;
  let emit: Handler = () => undefined;
  beforeEach(() => {
    mocks.onEvents.mockImplementation((handler: Handler) => {
      emit = handler;
      return () => {};
    });
  });

  /** Holds every response of `mock` until `release` is called. */
  function hold<T>(mock: { mockImplementation: (fn: () => Promise<T>) => unknown }, value: T) {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => (release = resolve));
    mock.mockImplementation(() => gate.then(() => value));
    return () => release();
  }

  async function event(name = "data-changed") {
    await act(async () => emit({ name }));
    await flush();
  }

  const busy = (container: HTMLElement) =>
    container.querySelector("main [role='status'][aria-busy='true']");

  it("refreshes after the end of a session and after a finished import as well", async () => {
    await renderApp();
    const calls = () => mocks.sessionSummary.mock.calls.length;
    const before = calls();
    mocks.snapshot.mockResolvedValue(fx.snapshot());
    await act(async () => emit({ name: "session-ended", payload: { sessionId: "s1" } }));
    await flush();
    expect(calls()).toBe(before + 1);
    mocks.snapshot.mockResolvedValue(fx.snapshot());
    await act(async () =>
      emit({
        name: "import-progress",
        payload: { done: 3, total: 3, finished: true, cancelled: false },
      }),
    );
    await flush();
    expect(calls()).toBe(before + 2);
  });

  it("shows a new battle in History, keeps the filter and the scroll", async () => {
    const scrolled = vi.fn();
    vi.stubGlobal("scrollTo", scrolled);
    try {
      const { container } = await renderApp();
      await go("Historia");
      await showBattles();
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 1_200));
      });
      await pickValley();
      const rows = () => container.querySelectorAll(".hrow-list > li").length;
      expect(rows()).toBe(12);
      scrolled.mockClear();
      mocks.snapshot.mockResolvedValue(fx.snapshot());
      const release = hold(mocks.battleHistory, fx.historyPage(13));
      await event();
      expect(rows()).toBe(12);
      expect(busy(container)).toBeNull();
      release();
      await flush();
      await frame();
      expect(rows()).toBe(13);
      // Only the battle that arrived enters (spec 29 §6); the rows that were there stay put.
      const entering = Array.from(container.querySelectorAll(".hrow-list li.row-enter"));
      expect(entering.map((row) => row.getAttribute("data-flip"))).toEqual(["battle-12"]);
      expect(screen.getByRole("combobox", { name: "Mapa" })).toHaveValue("Test Valley");
      expect(mocks.battleHistory).toHaveBeenLastCalledWith(
        expect.objectContaining({ mapKey: "91_test_valley", cursor: null }),
      );
      expect(scrolled).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("keeps the rows loaded with Show more after a refresh, with the new battle on top", async () => {
    const first = fx.historyPage(3);
    mocks.battleHistory.mockResolvedValue({ ...first, nextCursor: { t: 1 } });
    const { container } = await renderApp();
    await go("Historia");
    await showBattles();
    const more = fx.historyPage(6);
    more.items = more.items.slice(3);
    mocks.battleHistory.mockResolvedValueOnce({ ...more, nextCursor: null });
    fireEvent.click(screen.getByRole("button", { name: "Pokaż starsze" }));
    await flush();
    const ids = () =>
      Array.from(container.querySelectorAll(".hrow-list > li .hrow")).map((row) =>
        row.getAttribute("aria-label"),
      );
    expect(container.querySelectorAll(".hrow-list > li")).toHaveLength(6);
    const fresh = fx.historyPage(7);
    const newest = { ...fresh.items[6], battleId: "brand-new", battleTime: Date.now() };
    mocks.battleHistory.mockResolvedValue({
      items: [newest, ...first.items],
      nextCursor: { t: 1 },
    });
    mocks.snapshot.mockResolvedValue(fx.snapshot());
    await event();
    await frame();
    expect(container.querySelectorAll(".hrow-list > li")).toHaveLength(7);
    expect(ids()).toHaveLength(7);
    expect(screen.queryByRole("button", { name: "Pokaż starsze" })).toBeNull();
  });

  it("refreshes Goals and Battle as well", async () => {
    await renderApp();
    await go("Cele");
    const weekly = mocks.weeklyReport.mock.calls.length;
    mocks.snapshot.mockResolvedValue(fx.snapshot());
    await event();
    expect(mocks.weeklyReport.mock.calls.length).toBe(weekly + 1);
    await go("Sesja");
    fireEvent.click(screen.getAllByRole("button", { name: BATTLE_BUTTON })[0]);
    await flush();
    const views = mocks.battleView.mock.calls.length;
    mocks.snapshot.mockResolvedValue(fx.snapshot());
    await event();
    expect(mocks.battleView.mock.calls.length).toBe(views + 1);
  });
});

describe("loading screen (spec 29 §5)", () => {
  type Handler = (event: { name: string; payload?: unknown }) => void;
  let emit: Handler = () => undefined;
  beforeEach(() => {
    mocks.onEvents.mockImplementation((handler: Handler) => {
      emit = handler;
      return () => {};
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  const bar = () => screen.queryByRole("progressbar", { name: "Wczytywanie" });

  it("never appears when the first snapshot is there within 400 ms", async () => {
    vi.useFakeTimers();
    mocks.snapshot.mockImplementation(
      () => new Promise((resolve) => setTimeout(() => resolve(fx.snapshot()), 300)),
    );
    render(
      <LanguageProvider initial="pl">
        <App />
      </LanguageProvider>,
    );
    await act(async () => {
      vi.advanceTimersByTime(350);
    });
    expect(bar()).toBeNull();
    await act(async () => {
      vi.advanceTimersByTime(100);
    });
    await flush();
    expect(bar()).toBeNull();
    expect(screen.getByRole("navigation", { name: "Główna nawigacja" })).toBeInTheDocument();
  });

  it("shows the outline on a slow start without a number, then fills, holds and fades", async () => {
    vi.useFakeTimers();
    let release: () => void = () => undefined;
    mocks.snapshot.mockImplementation(
      () => new Promise((resolve) => (release = () => resolve(fx.snapshot()))),
    );
    const { container } = render(
      <LanguageProvider initial="pl">
        <App />
      </LanguageProvider>,
    );
    await act(async () => {
      vi.advanceTimersByTime(399);
    });
    expect(bar()).toBeNull();
    await act(async () => {
      vi.advanceTimersByTime(1);
    });
    const shown = bar()!;
    expect(shown).not.toHaveAttribute("aria-valuenow");
    expect(shown).toHaveClass("loading-pulse");
    expect(shown.textContent).toBe("");
    const rise = () => container.querySelector(".loading-rise")!.getAttribute("style") ?? "";
    expect(rise()).toContain("scaleY(0.08)");
    release();
    await flush();
    expect(bar()).not.toBeNull();
    expect(rise()).toContain("scaleY(1)");
    expect(bar()).not.toHaveClass("loading-pulse");
    await act(async () => {
      vi.advanceTimersByTime(449);
    });
    expect(bar()).not.toHaveClass("loading-out");
    await act(async () => {
      vi.advanceTimersByTime(1);
    });
    expect(bar()).toHaveClass("loading-out");
    await act(async () => {
      vi.advanceTimersByTime(200);
    });
    expect(bar()).toBeNull();
  });

  it("follows the first import into an empty database and leaves with the first battles", async () => {
    // No session and no battle in the history: an empty database.
    mocks.snapshot.mockResolvedValue(fx.snapshot({ activeSession: null, recentSessions: [] }));
    mocks.battleHistory.mockResolvedValue({ items: [], nextCursor: null });
    await renderApp();
    expect(bar()).toBeNull();
    await act(async () =>
      emit({
        name: "import-progress",
        payload: { done: 0, total: 400, finished: false, cancelled: false },
      }),
    );
    expect(bar()).toHaveAttribute("aria-valuenow", "0");
    expect(bar()).toHaveAttribute("aria-valuemin", "0");
    expect(bar()).toHaveAttribute("aria-valuemax", "100");
    await act(async () =>
      emit({
        name: "import-progress",
        payload: { done: 100, total: 400, finished: false, cancelled: false },
      }),
    );
    expect(bar()).toHaveAttribute("aria-valuenow", "25");
    expect(bar()).not.toHaveClass("loading-pulse");
    // The first batch stored old battles without a session: the history is no longer empty.
    // While the history is asked again, the last answer holds (no flicker).
    let answer: () => void = () => undefined;
    mocks.battleHistory.mockImplementation(
      () => new Promise((resolve) => (answer = () => resolve(fx.historyPage(3)))),
    );
    mocks.snapshot.mockResolvedValue(fx.snapshot({ activeSession: null, recentSessions: [] }));
    await act(async () => emit({ name: "data-changed" }));
    await flush();
    expect(bar()).not.toHaveClass("loading-finishing");
    answer();
    await flush();
    expect(bar()).toHaveClass("loading-finishing");
  });

  it("stays away for a history without sessions during a background scan", async () => {
    mocks.snapshot.mockResolvedValue(fx.snapshot({ activeSession: null, recentSessions: [] }));
    await renderApp();
    await act(async () =>
      emit({
        name: "import-progress",
        payload: { done: 0, total: 5, finished: false, cancelled: false },
      }),
    );
    expect(bar()).toBeNull();
    expect(mocks.battleHistory).toHaveBeenCalledWith({
      vehicleId: null,
      mapKey: null,
      dataQuality: "all",
      wn8Availability: "all",
      dateFrom: null,
      dateTo: null,
      cursor: null,
      pageSize: 1,
    });
  });

  it("stays away during a background import when there are battles: the import bar shows", async () => {
    await renderApp();
    await act(async () =>
      emit({
        name: "import-progress",
        payload: { done: 10, total: 400, finished: false, cancelled: false },
      }),
    );
    expect(bar()).toBeNull();
    // Spec 36 B6: the label and the count are two elements.
    expect(screen.getByText("Odczyt powtórek")).toBeInTheDocument();
    expect(screen.getByText("10 z 400")).toBeInTheDocument();
  });

  it("has no pulse and leaves at once with reduced motion", async () => {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query.includes("reduce"),
      media: query,
      addEventListener() {},
      removeEventListener() {},
    }));
    vi.useFakeTimers();
    let release: () => void = () => undefined;
    mocks.snapshot.mockImplementation(
      () => new Promise((resolve) => (release = () => resolve(fx.snapshot()))),
    );
    render(
      <LanguageProvider initial="pl">
        <App />
      </LanguageProvider>,
    );
    await act(async () => {
      vi.advanceTimersByTime(400);
    });
    expect(bar()).not.toBeNull();
    expect(bar()).not.toHaveClass("loading-pulse");
    release();
    await flush();
    expect(bar()).toBeNull();
  });
});

describe("new battle motion (spec 29 §6)", () => {
  type Handler = (event: { name: string; payload?: unknown }) => void;
  let emit: Handler = () => undefined;
  const animate = vi.fn();
  beforeEach(() => {
    mocks.onEvents.mockImplementation((handler: Handler) => {
      emit = handler;
      return () => {};
    });
    animate.mockClear();
    Object.defineProperty(Element.prototype, "animate", { value: animate, configurable: true });
  });
  afterEach(() => {
    delete (Element.prototype as { animate?: unknown }).animate;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
  async function newBattle(summary = fx.summary(10, 3_400)) {
    mocks.snapshot.mockResolvedValue(fx.snapshot());
    mocks.sessionSummary.mockResolvedValue(summary);
    await act(async () => emit({ name: "data-changed" }));
    await flush();
  }

  it("lets a new row enter History at the top and glides the rest down", async () => {
    layOutRows(500);
    const { container } = await renderApp();
    await go("Historia");
    await showBattles();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 1_200));
    });
    const page = fx.historyPage(12);
    const newest = { ...page.items[0], battleId: "brand-new" };
    mocks.battleHistory.mockResolvedValue({ items: [newest, ...page.items], nextCursor: null });
    animate.mockClear();
    await newBattle();
    await frame();
    const rows = Array.from(container.querySelectorAll(".hrow-list > li"));
    const entering = rows.filter((row) => row.classList.contains("row-enter"));
    expect(entering).toHaveLength(1);
    expect(entering[0].getAttribute("data-flip")).toBe("brand-new");
    // The old rows moved one row (60 px) down: each glides from its old place. Rows every 60 px
    // from 200 in a 500 px window: the five that started above the bottom edge move, the rows
    // below the window before and after are left alone.
    expect(animate).toHaveBeenCalledTimes(5);
    for (const [frames] of animate.mock.calls)
      expect(frames[0]).toEqual({ transform: "translate(0px, -60px)" });
  });

  it("moves no rows in History on a filter change", async () => {
    layOutRows(2_000);
    await renderApp();
    await go("Historia");
    await showBattles();
    animate.mockClear();
    // The filtered page starts with another battle, so the rows that stay would move down.
    const page = fx.historyPage(5);
    mocks.battleHistory.mockResolvedValue({
      items: [{ ...page.items[0], battleId: "other" }, ...page.items],
      nextCursor: null,
    });
    await pickValley();
    await frame();
    expect(animate).not.toHaveBeenCalled();
  });
});

// Every option of Settings has its tests in settings.test.tsx.
describe("Settings screen", () => {
  it("deletes data only after typing the word in the current language", async () => {
    await renderApp("en");
    await go("Settings");
    await openTab("Privacy");
    await go("Delete the data");
    const dialog = screen.getByRole("dialog");
    const confirm = within(dialog).getByRole("button", { name: "Delete all data" });
    expect(confirm).toBeDisabled();
    fireEvent.change(within(dialog).getByRole("textbox"), { target: { value: "USUŃ" } });
    expect(confirm).toBeDisabled();
    fireEvent.change(within(dialog).getByRole("textbox"), { target: { value: "DELETE" } });
    fireEvent.click(confirm);
    await flush();
    expect(mocks.deleteAllData).toHaveBeenCalledTimes(1);
  });
});

/**
 * Spec 25 §5 and §8: every screen in the states loading / empty / error / no XVM / too few
 * battles, where the state exists for that screen. The matrix with these test names is in
 * the author's E5-fix stage notes.
 */
describe("screen states (spec 25 §5)", () => {
  const pending = () => new Promise<never>(() => {});
  const failure = { code: "database_error" };
  const errorText = "Zapis lub odczyt danych się nie powiódł";
  function withoutXvm() {
    const base = fx.snapshot();
    return fx.snapshot({
      advancedStatus: { xvmEnabled: false, xvmLastUpdatedAt: null },
      wn8Presentation: {
        ...base.wn8Presentation,
        expectedValues: {
          ...base.wn8Presentation.expectedValues,
          availability: "unavailable",
          sourceVersion: null,
        },
      },
    } as never);
  }
  describe("shell", () => {
    it("is loading until the snapshot arrives and explains a snapshot error with a retry", async () => {
      mocks.snapshot.mockReturnValue(pending());
      await renderApp();
      expect(screen.getByRole("status")).toHaveTextContent("Wczytywanie");
      cleanup();
      mocks.snapshot.mockReset();
      mocks.snapshot.mockRejectedValueOnce(failure).mockResolvedValue(fx.snapshot());
      await renderApp();
      expect(screen.getByRole("alert")).toHaveTextContent(errorText);
      await go("Spróbuj ponownie");
      expect(screen.getByRole("heading", { level: 1, name: SESSION_TITLE })).toBeInTheDocument();
    });
  });

  describe("Settings", () => {
    it("is usable while the catalog status and the diagnostic report are loading", async () => {
      mocks.vehicleClassCatalogStatus.mockReturnValue(pending());
      mocks.diagnostics.mockReturnValue(pending());
      await renderApp();
      await go("Ustawienia");
      expect(screen.getByRole("heading", { name: "Ustawienia" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Znajdź grę" })).toBeEnabled();
      await openTab("Dane");
      expect(screen.getByText("Katalog pojazdów nie jest jeszcze gotowy.")).toBeInTheDocument();
      await openTab("O aplikacji");
      expect(screen.getByRole("button", { name: "Skopiuj raport diagnostyczny" })).toBeDisabled();
    });

    it("says what is missing before the game folder, WN8 data and catalog exist", async () => {
      const base = fx.snapshot();
      mocks.snapshot.mockResolvedValue(
        fx.snapshot({
          sourceStatus: { ...base.sourceStatus, configured: false, gameRootDisplay: null },
          wn8Presentation: {
            ...base.wn8Presentation,
            expectedValues: { ...base.wn8Presentation.expectedValues, sourceVersion: null },
          },
        } as never),
      );
      mocks.vehicleClassCatalogStatus.mockResolvedValue({ vehicleCount: 0, sourceVersion: null });
      await renderApp();
      await go("Ustawienia");
      expect(screen.getByText("Nie wybrano folderu gry.")).toBeInTheDocument();
      await openTab("Dane");
      expect(screen.getByText(/^Brak pobranych danych\./u)).toBeInTheDocument();
      expect(screen.getByText("Katalog pojazdów nie jest jeszcze gotowy.")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Odczytaj wszystkie powtórki" })).toBeDisabled();
    });

    it("explains a failed action and survives a failed diagnostic report", async () => {
      mocks.diagnostics.mockRejectedValue(failure);
      mocks.detectInstallations.mockRejectedValue(failure);
      await renderApp();
      await go("Ustawienia");
      await openTab("O aplikacji");
      expect(screen.getByRole("button", { name: "Skopiuj raport diagnostyczny" })).toBeDisabled();
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      await openTab("Gra");
      await go("Znajdź grę");
      expect(screen.getByRole("alert")).toHaveTextContent(errorText);
    });

    it("shows XVM as off without a refresh button", async () => {
      mocks.snapshot.mockResolvedValue(withoutXvm());
      await renderApp();
      await go("Ustawienia");
      await openTab("Dane");
      expect(screen.getByRole("checkbox", { name: "Dane WN8" })).not.toBeChecked();
      expect(screen.queryByRole("button", { name: "Odśwież dane WN8" })).not.toBeInTheDocument();
      expect(screen.getByText(/^Wyłączone\./u)).toBeInTheDocument();
    });
  });
});

describe("texts", () => {
  it.each(["pl", "en"] as const)("no screen shows a code in %s", async (language) => {
    mocks.snapshot.mockResolvedValue(fx.snapshot({ activeChallenge: fx.activeChallenge() }));
    await renderApp(language);
    for (const label of language === "pl"
      ? ["Czołgi", "Cele", "Historia", "Ustawienia", "Sesja"]
      : ["Tanks", "Goals", "History", "Settings", "Session"]) {
      await go(label);
      expectNoCodes(document.body);
    }
  });
});

describe("game folder (hotfix 1.0.0-beta.3)", () => {
  const unconfigured = () => {
    const base = fx.snapshot();
    return fx.snapshot({
      configured: false,
      activeSession: null,
      recentSessions: [],
      sourceStatus: { ...base.sourceStatus, configured: false, gameRootDisplay: null },
    } as never);
  };

  it("lets Settings choose the folder by hand next to detection", async () => {
    mocks.pickGameFolder.mockResolvedValue(String.raw`D:\Games\World_of_Tanks_EU\replays`);
    await renderApp();
    await go("Ustawienia");
    expect(screen.getByRole("button", { name: "Znajdź grę" })).toBeEnabled();
    await go("Wskaż inny");
    expect(mocks.pickGameFolder).toHaveBeenCalledTimes(1);
    // The backend normalizes and checks the folder; the window passes it on unchanged.
    expect(mocks.configureLocal).toHaveBeenCalledWith(
      String.raw`D:\Games\World_of_Tanks_EU\replays`,
      "pl",
    );
    expect(screen.getByRole("status")).toHaveTextContent("Zapisano");
  });

  it("does nothing when the folder dialog is closed without a choice", async () => {
    await renderApp();
    await go("Ustawienia");
    await go("Wskaż inny");
    expect(mocks.pickGameFolder).toHaveBeenCalledTimes(1);
    expect(mocks.configureLocal).not.toHaveBeenCalled();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByText("Zapisano")).not.toBeInTheDocument();
  });

  it("says exactly what is wrong with a chosen folder", async () => {
    mocks.pickGameFolder.mockResolvedValue(String.raw`D:\Games\World_of_Tanks_EU`);
    mocks.configureLocal.mockRejectedValue({ code: "replays_folder_empty" });
    await renderApp();
    await go("Ustawienia");
    await go("Wskaż inny");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Folder z nagraniami bitew (replays) jest pusty. W grze włącz Ustawienia → Ogólne → Nagrywaj bitwy",
    );
    expect(screen.queryByText("Zapisano")).not.toBeInTheDocument();
  });

  it("says when detection finds nothing and offers the manual choice", async () => {
    await renderApp("en");
    await go("Settings");
    await go("Find the game");
    expect(
      screen.getByText("The game was not found on this computer. Choose the folder manually."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Choose another" })).toBeEnabled();
  });

  it("shows the detected folders and uses the one picked", async () => {
    mocks.detectInstallations.mockResolvedValue([String.raw`E:\Games\World_of_Tanks_NA`]);
    await renderApp();
    await go("Ustawienia");
    await go("Znajdź grę");
    expect(screen.queryByText(/Nie znaleziono gry/)).not.toBeInTheDocument();
    await go("Użyj tego folderu");
    expect(mocks.configureLocal).toHaveBeenCalledWith(String.raw`E:\Games\World_of_Tanks_NA`, "pl");
  });

  it("asks for the game folder on Session at the first start, with detection and manual choice", async () => {
    mocks.snapshot.mockResolvedValue(unconfigured());
    mocks.detectInstallations.mockResolvedValue([String.raw`D:\Games\World_of_Tanks_EU`]);
    mocks.pickGameFolder.mockResolvedValue(String.raw`F:\WoT\WorldOfTanks.exe`);
    await renderApp();
    expect(screen.getByRole("heading", { name: "Folder gry" })).toBeInTheDocument();
    expect(screen.getByText(/folder z nagraniami bitew \(replays\) w nim/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Otwórz Ustawienia" })).not.toBeInTheDocument();
    expect(screen.queryByText(/a wyniki sesji pojawią się/)).not.toBeInTheDocument();
    await go("Znajdź grę");
    await go("Użyj tego folderu");
    expect(mocks.configureLocal).toHaveBeenLastCalledWith(
      String.raw`D:\Games\World_of_Tanks_EU`,
      "pl",
    );
    await go("Wskaż ręcznie");
    expect(mocks.configureLocal).toHaveBeenLastCalledWith(
      String.raw`F:\WoT\WorldOfTanks.exe`,
      "pl",
    );
  });

  it("explains a wrong folder on the first start screen", async () => {
    mocks.snapshot.mockResolvedValue(unconfigured());
    mocks.pickGameFolder.mockResolvedValue(String.raw`D:\Temp\NotAGame`);
    mocks.configureLocal.mockRejectedValue({ code: "game_executable_missing" });
    await renderApp("en");
    await go("Choose manually");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "This folder has no WorldOfTanks.exe file.",
    );
    expectNoCodes(document.body);
  });
});

describe("UI review (spec 31 §5)", () => {
  it("says in one sentence what to do on every empty screen", async () => {
    mocks.snapshot.mockResolvedValue(fx.snapshot({ activeSession: null, recentSessions: [] }));
    mocks.vehicleHistoryOverview.mockResolvedValue(fx.overview(0));
    mocks.battleHistory.mockResolvedValue({ items: [], nextCursor: null });
    mocks.damastSessions.mockResolvedValue(fx.damastPage([]));
    mocks.recentTotals.mockResolvedValue(fx.recentTotals(0));
    await renderApp();
    const texts: string[] = [];
    const collect = () =>
      texts.push(
        ...[...document.querySelectorAll(".card.state > p, .screen-state > p")].map(
          (p) => p.textContent ?? "",
        ),
      );
    collect();
    await go("Czołgi");
    collect();
    await go("Historia");
    collect();
    await showBattles();
    collect();
    expect(texts).toHaveLength(4);
    for (const text of texts) expect(text).toMatch(/^[A-ZĄĆĘŁŃÓŚŹŻ][^.!?]*[^.!?\s]\.$/u);
  });
});

describe("Overview and the start screen (spec 32 §4)", () => {
  const noRecentSession = () =>
    fx.snapshot({
      activeSession: null,
      recentSessions: [fx.session({ id: "session-0", status: "ended", endedAt: fx.NOW })],
    });
  const openOverview = async () => {
    mocks.snapshot.mockResolvedValue(noRecentSession());
    mocks.performanceTrends.mockResolvedValue(fx.overviewTrends());
    await renderApp();
  };

  it("opens Overview without a recent session; it is first in the navigation", async () => {
    await openOverview();
    expect(screen.getByRole("heading", { name: /^Ostatnie 100/u, level: 1 })).toBeInTheDocument();
    const nav = screen.getByRole("navigation", { name: "Główna nawigacja" });
    const first = within(nav).getAllByRole("button")[0];
    expect(first).toHaveAccessibleName("Przegląd");
    expect(first).toHaveAttribute("aria-current", "page");
  });

  it("opens Session during a session, and a choice in the navigation wins", async () => {
    await renderApp();
    expect(screen.getByRole("list", { name: "Bitwy sesji" })).toBeInTheDocument();
    await go("Przegląd");
    expect(screen.getByRole("heading", { name: /^Ostatnie 100/u, level: 1 })).toBeInTheDocument();
  });

  it("keeps every number in one piece (no breakable space inside a number)", async () => {
    await openOverview();
    const main = screen.getByRole("main");
    expect(main.textContent).toMatch(/3\u00a0184/u);
    expect(main.textContent).not.toMatch(/\d[ \u2009]\d{3}/u);
  });
});

describe("automatic updates (spec 32 §5)", () => {
  it("asks once whether to check for updates and checks only after a yes", async () => {
    mocks.updateConsent.mockResolvedValue("unasked");
    await renderApp();
    const ask = screen.getByRole("group", { name: "Sprawdzać aktualizacje przy starcie?" });
    // Makieta RC-Start: what the check sends, said in the question itself.
    expect(ask).toHaveTextContent(/Nic o Tobie nie wysyła/u);
    expect(mocks.checkForUpdate).not.toHaveBeenCalled();
    fireEvent.click(within(ask).getByRole("button", { name: "Tak" }));
    await flush();
    expect(mocks.setUpdateConsent).toHaveBeenCalledWith(true);
    expect(mocks.checkForUpdate).toHaveBeenCalledTimes(1);
    await go("Dalej");
    expect(
      screen.queryByRole("group", { name: "Sprawdzać aktualizacje przy starcie?" }),
    ).not.toBeInTheDocument();
  });

  it("asks on the first-run screen once, below the folder", async () => {
    mocks.updateConsent.mockResolvedValue("unasked");
    mocks.snapshot.mockResolvedValue(fx.snapshot({ configured: false }));
    await renderApp();
    const asks = screen.getAllByRole("group", { name: "Sprawdzać aktualizacje przy starcie?" });
    expect(asks).toHaveLength(1);
    expect(mocks.checkForUpdate).not.toHaveBeenCalled();
  });

  it("says when the install failed and keeps the notice", async () => {
    mocks.updateConsent.mockResolvedValue("on");
    mocks.checkForUpdate.mockResolvedValue({ version: "1.0.1", notes: null });
    mocks.installUpdate.mockRejectedValue({ code: "update_error" });
    await renderApp();
    fireEvent.click(screen.getByRole("button", { name: "Zainstaluj i uruchom ponownie" }));
    await flush();
    expect(screen.getByRole("alert")).toHaveTextContent(/Nie udało się zainstalować/u);
    expect(screen.getByRole("region", { name: "Dostępna wersja 1.0.1" })).toBeInTheDocument();
  });

  it("checks once after the switch is turned on in Settings", async () => {
    await renderApp();
    await go("Ustawienia");
    await openTab("Prywatność");
    fireEvent.click(screen.getByRole("checkbox", { name: "Sprawdzanie aktualizacji" }));
    await flush();
    expect(mocks.checkForUpdate).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("checkbox", { name: "Sprawdzanie aktualizacji" }));
    await flush();
    fireEvent.click(screen.getByRole("checkbox", { name: "Sprawdzanie aktualizacji" }));
    await flush();
    expect(mocks.checkForUpdate).toHaveBeenCalledTimes(1);
  });

  it("makes no request after a no", async () => {
    mocks.updateConsent.mockResolvedValue("unasked");
    await renderApp();
    fireEvent.click(screen.getByRole("button", { name: "Nie" }));
    await flush();
    expect(mocks.setUpdateConsent).toHaveBeenCalledWith(false);
    expect(mocks.checkForUpdate).not.toHaveBeenCalled();
  });

  it("offers a found update and installs it only on a click", async () => {
    mocks.updateConsent.mockResolvedValue("on");
    mocks.checkForUpdate.mockResolvedValue({ version: "1.0.1", notes: "Poprawki." });
    await renderApp();
    const notice = screen.getByRole("region", { name: "Dostępna wersja 1.0.1" });
    expect(notice).toHaveTextContent("Poprawki.");
    expect(mocks.checkForUpdate).toHaveBeenCalledTimes(1);
    expect(mocks.installUpdate).not.toHaveBeenCalled();
    fireEvent.click(within(notice).getByRole("button", { name: "Później" }));
    expect(screen.queryByRole("region", { name: /Dostępna wersja/u })).not.toBeInTheDocument();
    cleanup();
    await renderApp();
    fireEvent.click(screen.getByRole("button", { name: "Zainstaluj i uruchom ponownie" }));
    await flush();
    expect(mocks.installUpdate).toHaveBeenCalledTimes(1);
  });

  it("has a switch in Privacy; without consent About points to the releases page", async () => {
    await renderApp();
    await go("Ustawienia");
    await openTab("Prywatność");
    expect(mocks.checkForUpdate).not.toHaveBeenCalled();
    const toggle = screen.getByRole("checkbox", { name: "Sprawdzanie aktualizacji" });
    expect(toggle).not.toBeChecked();
    fireEvent.click(toggle);
    await flush();
    expect(mocks.setUpdateConsent).toHaveBeenCalledWith(true);
    expect(toggle).toBeChecked();
    await openTab("O aplikacji");
    expect(screen.getByRole("tabpanel")).toHaveTextContent(
      "github.com/dataflorist02/afterbattle-beta/releases",
    );
  });
});

describe("first start (RC-Start, author's fixup after STOP 2)", () => {
  const unconfigured = () => {
    const base = fx.snapshot();
    return fx.snapshot({
      configured: false,
      activeSession: null,
      recentSessions: [],
      sourceStatus: { ...base.sourceStatus, configured: false, gameRootDisplay: null },
    } as never);
  };
  /** Focusable controls of the welcome screen in Tab order (DOM order, no positive tabindex). */
  const tabOrder = () =>
    [...screen.getByRole("main").querySelectorAll<HTMLElement>("button, input, [tabindex]")]
      .filter((element) => !(element as HTMLButtonElement).disabled && element.tabIndex === 0)
      .map((element) => element.textContent);

  // The look and the steps have their tests in start.test.tsx.
  it("goes through its controls in the order of the screen", async () => {
    mocks.snapshot.mockResolvedValueOnce(unconfigured()).mockResolvedValue(fx.snapshot());
    mocks.updateConsent.mockResolvedValue("unasked");
    mocks.pickGameFolder.mockResolvedValue(String.raw`D:\Games\World_of_Tanks_EU`);
    mocks.configureLocal.mockResolvedValue(fx.snapshot());
    await renderApp();
    expect(screen.getByText(/^Dwie rzeczy i można grać/u)).toBeVisible();
    expect(screen.getByText(/Nic o Tobie nie wysyła/u)).toBeVisible();
    expect(tabOrder()).toEqual(["Znajdź grę", "Wskaż ręcznie", "Tak", "Nie"]);
    expect(mocks.checkForUpdate).not.toHaveBeenCalled();
    await go("Wskaż ręcznie");
    expect(tabOrder()).toEqual(["Znajdź grę", "Wskaż inny", "Tak", "Nie", "Zaczynamy"]);
  });

  it("does not ask a player who already answered", async () => {
    mocks.updateConsent.mockResolvedValue("off");
    await renderApp();
    expect(
      screen.queryByRole("group", { name: "Sprawdzać aktualizacje przy starcie?" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Główna nawigacja" })).toBeInTheDocument();
  });
});

/** Spec 33 ("Żar"): temperature against the player's own average, one hot spot per screen. */
describe("Żar (spec 33)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
  function reduceMotion() {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query.includes("reduce"),
      media: query,
      addEventListener() {},
      removeEventListener() {},
    }));
  }
  const hotSpots = (container: HTMLElement) => Array.from(container.querySelectorAll(".ember-hot"));
  describe("Navigation", () => {
    const sessionLink = () =>
      within(screen.getByRole("navigation", { name: "Główna nawigacja" })).getByRole("button", {
        name: /Sesja/u,
      });

    it("puts a still ember dot by Session while a session runs, not a hot spot", async () => {
      await renderApp();
      const dot = sessionLink().querySelector(".rail-ember");
      expect(dot).not.toBeNull();
      expect(dot).toHaveAttribute("aria-hidden", "true");
      expect(dot).not.toHaveClass("ember-hot");
      expect(dot?.querySelector(".ember-breath")).toBeNull();
      // The running session is said in words as well.
      expect(sessionLink()).toHaveAccessibleName("Sesja");
      expect(sessionLink()).toHaveAccessibleDescription("sesja trwa");
    });

    it("has no dot without a running session", async () => {
      mocks.snapshot.mockResolvedValue(fx.snapshot({ activeSession: null }));
      await renderApp();
      expect(sessionLink().querySelector(".rail-ember")).toBeNull();
      expect(sessionLink()).not.toHaveAccessibleDescription();
    });
  });

  describe("Settings", () => {
    it("flashes once with 'Zapisano' after every save", async () => {
      await renderApp();
      await go("Ustawienia");
      await openTab("Ty");
      fireEvent.click(screen.getByRole("radio", { name: "English" }));
      await flush();
      const saved = screen.getByRole("status");
      const first = saved.querySelector(".ember-flash");
      expect(first).not.toBeNull();
      fireEvent.click(screen.getByRole("radio", { name: "Polski" }));
      await flush();
      // A new save starts a new flash (a new layer), not the old one again.
      expect(saved.querySelectorAll(".ember-flash")).toHaveLength(1);
      expect(saved.querySelector(".ember-flash")).not.toBe(first);
    });

    it("saves without a flash with reduced motion", async () => {
      reduceMotion();
      await renderApp();
      await go("Ustawienia");
      await openTab("Ty");
      fireEvent.click(screen.getByRole("radio", { name: "English" }));
      await flush();
      const saved = screen.getByRole("status");
      expect(saved).toHaveTextContent("Saved");
      expect(saved.querySelector(".ember-flash")).toBeNull();
    });
  });

  describe("'Jak to działa' (spec 33 §4)", () => {
    /** A constant of the Rust backend, read from its source. */
    const rust = (file: string, name: string) =>
      Number(new RegExp(`const ${name}: \\w+ = (\\d+)`).exec(readFileSync(file, "utf8"))?.[1]);
    async function openEntry(title: string): Promise<HTMLElement> {
      await renderApp();
      await go("Ustawienia");
      await openTab("O aplikacji");
      const button = screen.getByRole("button", { name: title });
      fireEvent.click(button);
      await flush();
      expect(button).toHaveAttribute("aria-expanded", "true");
      return document.getElementById(button.getAttribute("aria-controls")!)!;
    }

    // Seven since rc.5: the entry about the summaries left with their cards.
    it("says who the averages compare with and where other players are shown (spec 37 p. 5)", async () => {
      for (const [language, page, text] of [
        [
          "pl",
          "Ustawienia",
          "Średnie i temperatura porównują Cię tylko z Twoimi wcześniejszymi bitwami. Innych graczy pokazuje tylko sekcja Na tle graczy z Twoich bitew.",
        ],
        [
          "en",
          "Settings",
          "Averages and temperature compare you only with your own earlier battles. Other players are shown only in the section Against the players in your battles.",
        ],
      ] as const) {
        await renderApp(language);
        await go(page);
        await openTab(language === "pl" ? "O aplikacji" : "About");
        expect(screen.getByText(text)).toBeInTheDocument();
        cleanup();
      }
    });

    it("which battles count, and when a session ends (the setting)", async () => {
      const entry = await openEntry("Które bitwy się liczą");
      expect(entry).toHaveTextContent(/Bitwy losowe z pełnymi wynikami/u);
      expect(entry).toHaveTextContent(/Pluton się liczy/u);
      expect(entry).toHaveTextContent(/po 60 min bez bitwy/u);
    });

    it("the own average with the thresholds of the code", async () => {
      const entry = await openEntry("Twoja średnia");
      expect(MIN_BASELINE_BATTLES).toBe(
        rust("src-tauri/src/session_insights.rs", "MIN_BASELINE_BATTLES"),
      );
      expect(MIN_SESSION_BATTLES).toBe(
        rust("src-tauri/src/session_insights.rs", "MIN_SESSION_BATTLES"),
      );
      expect(entry).toHaveTextContent(new RegExp(`od ${MIN_SESSION_BATTLES} bitew w sesji`, "u"));
      expect(entry).toHaveTextContent(
        new RegExp(`co najmniej ${MIN_BASELINE_BATTLES} bitew wcześniej`, "u"),
      );
      expect(entry).toHaveTextContent(
        /ostatnie 20 bitew, także z trwającej sesji, wobec średniej ze 100 ostatnich sprzed niej, od 10 bitew/u,
      );
      expect(entry).toHaveTextContent(/ostatnie 100 bitew wobec 100 wcześniejszych/u);
    });

    it("WN8 and XVM", async () => {
      const entry = await openEntry("WN8 i XVM");
      expect(entry).toHaveTextContent(/wartości oczekiwanych XVM/u);
      expect(entry).toHaveTextContent(/raz na dobę/u);
    });

    it("the players of your battles with the A-1 limits of the backend", async () => {
      const entry = await openEntry("Na tle graczy");
      const rows = rust("src-tauri/src/reference.rs", "MIN_ROWS");
      const approximate = rust("src-tauri/src/reference.rs", "MIN_ROWS_APPROXIMATE");
      const own = rust("src-tauri/src/reference.rs", "MIN_OWN_BATTLES");
      expect([rows, approximate, own]).toEqual([200, 50, 10]);
      expect(entry).toHaveTextContent(new RegExp(`od ${rows} wyników`, "u"));
      expect(entry).toHaveTextContent(new RegExp(`od ${approximate} orientacyjnie`, "u"));
      expect(entry).toHaveTextContent(new RegExp(`mediana od ${own} bitew w grupie`, "u"));
      expect(entry).toHaveTextContent(/od VI poziomu/u);
      expect(entry).toHaveTextContent(/50 = środek graczy/u);
      // The A-1 legend as a sentence lives here; on the screen only its signs stay.
      expect(entry).toHaveTextContent(/Pasek: środkowa połowa graczy/u);
    });

    it("the temperature with the thresholds of the code", async () => {
      const entry = await openEntry("Temperatura (żar i chłód)");
      expect(entry).toHaveTextContent(new RegExp(`mniej niż ±${USUAL_PERCENT}%`, "u"));
      expect(entry).toHaveTextContent(new RegExp(`pełny przy ±${FULL_HEAT_PERCENT}%`, "u"));
      // Spec 36 B8: the seven states, since spec 38 of the background, with the thresholds of ember.ts.
      expect(entry).toHaveTextContent(
        new RegExp(
          `ciepłe od \\+${USUAL_PERCENT}%, rozgrzane od \\+${STEEL_HOT_PERCENT}%, rozżarzone od \\+${FULL_HEAT_PERCENT}%`,
          "u",
        ),
      );
      expect(entry).toHaveTextContent(
        new RegExp(
          `chłodne od −${USUAL_PERCENT}%, oszronione od −${STEEL_HOT_PERCENT}%, zmrożone od −${FULL_HEAT_PERCENT}%`,
          "u",
        ),
      );
      expect(plain(entry.textContent)).toMatch(/temperaturę od 3 bitew/u);
      expect(entry).not.toHaveTextContent(/[Ii]skry tylko na karcie/u);
      expect(entry).toHaveTextContent(/nigdy do innych graczy/u);
    });

    it("Damast (spec 34) with the numbers of the code", async () => {
      const entry = await openEntry("Damast");
      expect(DAMAST_REFERENCE_BATTLES).toBe(rust("src-tauri/src/baseline.rs", "MAX_WINDOW"));
      expect([WN8_WEIGHT, DAMAGE_WEIGHT, MIN_TIER_BATTLES]).toEqual([0.6, 0.4, 10]);
      expect(entry).toHaveTextContent(
        new RegExp(
          `${WN8_WEIGHT * 100}% WN8 wobec Twojej średniej WN8 i ${DAMAGE_WEIGHT * 100}% obrażeń`,
          "u",
        ),
      );
      expect(entry).toHaveTextContent(
        new RegExp(`z ostatnich ${DAMAST_REFERENCE_BATTLES} bitew przed sesją`, "u"),
      );
      expect(entry).toHaveTextContent(new RegExp(`mniej niż ${MIN_TIER_BATTLES} bitwach`, "u"));
      expect(entry).toHaveTextContent(new RegExp(`granicą ±${USUAL_PERCENT}%`, "u"));
      expect(entry).toHaveTextContent(/Sam tier nie podnosi wyniku/u);
      expect(entry).toHaveTextContent(
        /Najlepsza bitwa sesji — wszędzie w aplikacji — to ta z najwyższym wynikiem/u,
      );
      expect(entry).toHaveTextContent(
        /Temperatura sesji — w Sesji, w Przeglądzie, w termogramie i na płytce/u,
      );
      expect(entry).toHaveTextContent(/oczko we wzorze to wygrana/u);
      expect(entry).toHaveTextContent(/raz, po zamknięciu sesji, nigdy w jej trakcie/u);
      expect(entry).toHaveTextContent(
        new RegExp(`Karta ${CARD_WIDTH}×${CARD_HEIGHT}.*bez nicku i ID konta`, "u"),
      );
      expect(entry).toHaveTextContent(/nic nie jest wysyłane/u);
    });

    it("privacy and updates", async () => {
      const entry = await openEntry("Prywatność i aktualizacje");
      expect(entry).toHaveTextContent(/zostają na tym komputerze, bez telemetrii/u);
      expect(entry).toHaveTextContent(/dopiero po kliknięciu/u);
    });

    it("has every entry in English as well", async () => {
      await renderApp("en");
      await go("Settings");
      await openTab("About");
      const about = screen.getByRole("tabpanel");
      expect(within(about).getByRole("heading", { name: "How it works" })).toBeInTheDocument();
      expect(
        within(about)
          .getAllByRole("button")
          .filter((button) => button.hasAttribute("aria-expanded")),
      ).toHaveLength(10);
      expect(within(about).getByRole("button", { name: "Damast" })).toBeInTheDocument();
    });
  });

  describe("one hot spot per screen (spec 33 §1)", () => {
    it("lets at most one place glow on every screen, Settings none", async () => {
      mocks.snapshot.mockResolvedValue(fx.snapshot({ activeChallenge: fx.activeChallenge() }));
      // battle-4 is the session's best battle (its highest r).
      mocks.damastSession.mockImplementation((id: string) =>
        Promise.resolve(fx.damastWithBest(4, id)),
      );
      const { container } = await renderApp();
      // On Session the best battle glows (spec 38, 2C): its dot and its damage.
      const count: Record<string, number> = {
        Sesja:
          container.querySelectorAll(".battle .glow, .goal .glow, .damast-tile .glow").length +
          hotSpots(container).length,
      };
      fireEvent.click(screen.getAllByRole("button", { name: BATTLE_BUTTON })[0]);
      await flush();
      // On Battle it is the line of the player's tank (spec 38, stage 4).
      count.Bitwa =
        hotSpots(container).length +
        container.querySelectorAll('.timeline-past [data-kind="player"]').length;
      for (const page of ["Przegląd", "Historia", "Czołgi", "Cele", "Ustawienia"]) {
        await go(page);
        count[page] =
          container.querySelectorAll(".tank-bar[data-hot]").length +
          container.querySelectorAll(".battle .glow, .goal .glow, .damast-tile .glow").length +
          hotSpots(container).length;
      }
      await go("Historia");
      await showBattles();
      count["Historia, bitwy"] = container.querySelectorAll(".hrow .glow").length;
      expect(count).toEqual({
        Sesja: 1,
        Bitwa: 1,
        Przegląd: 1,
        Historia: 1,
        Czołgi: 1,
        Cele: 1,
        Ustawienia: 0,
        "Historia, bitwy": 1,
      });
    });
  });

  describe("nothing during a battle (spec 33 §1, Fair Play)", () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    it("moves and counts nothing while a session runs without a new battle, the game in front", async () => {
      // The app never knows a battle is on (Fair Play); while one is played, the session runs,
      // no replay arrives and the game window has the focus.
      const { container } = await renderApp();
      expect(screen.getByRole("button", { name: "Sesja" })).toHaveAccessibleDescription(
        "sesja trwa",
      );
      const calls = () =>
        Object.fromEntries(
          Object.entries(mocks).map(([name, mock]) => [name, mock.mock.calls.length]),
        );
      const before = calls();
      const html = container.innerHTML;
      vi.useFakeTimers();
      act(() => {
        window.dispatchEvent(new Event("blur"));
      });
      expect(document.documentElement.dataset.window).toBe("background");
      act(() => {
        vi.advanceTimersByTime(15 * 60_000);
      });
      vi.useRealTimers();
      await flush();
      // Nothing asked the backend again, nothing was counted again, nothing new moves.
      expect(calls()).toEqual(before);
      expect(container.innerHTML).toBe(html);
      expect(
        container.querySelector(".ember-sweep, .ember-heat, .ember-flash, .tile-new"),
      ).toBeNull();
      act(() => {
        window.dispatchEvent(new Event("focus"));
      });
      expect(document.documentElement.dataset.window).toBeUndefined();
    });
  });

  describe("less text on the screens (spec 33 §4)", () => {
    /**
     * Explaining sentences that may stay on the screens: empty states and errors only (one
     * sentence of what to do). Empty: with full data no screen explains how it counts.
     */
    const ALLOWED_EXPLANATIONS: RegExp[] = [
      // Last week without goals: a state (too few battles back then), not an explanation.
      /^Bez celów: za mało wcześniejszych bitew \(\d+ bitew w tamtym tygodniu\)\.$/u,
      // WN8 off: a state with where to turn it on.
      /^WN8: wyłączone \(Ustawienia, grupa Dane\)\.$/u,
      // No finished goals yet: an empty state.
      /^Nie masz jeszcze zakończonych celów\.$/u,
    ];
    /**
     * Not explanations, so not on the list above: lines of labels and numbers, and content the
     * player reads for itself (insights and the first summary sentence).
     */
    const DATA_AND_CONTENT: RegExp[] = [
      /^· \p{L}+ [IVX]+ · \d+ bit(wy|ew)$/u,
      /^Czołgi \p{L}+ [IVX]+ · [\d\s]+ wynik(i|ów) graczy$/u,
      /^\d+ udane · \d+ z \d+ bitew$/u,
      /^\d+ z \d+ · jednostronny przebieg$/u,
    ];
    /** A sentence or a note of five words or more, outside summaries and "Jak to działa". */
    function explanations(root: HTMLElement): string[] {
      const texts = Array.from(root.querySelectorAll<HTMLElement>("p, .muted, [class*='note']"))
        // Spec 36 B6: a row of facts is separate numbers and labels, never a sentence.
        .filter(
          (element) => !element.closest(".recap, .how, [role='dialog'], nav, .app-footer, .facts"),
        )
        .map((element) => (element.textContent ?? "").replace(/\s+/g, " ").trim())
        .filter((text) => (text.match(/\p{L}+/gu) ?? []).length >= 5)
        .filter((text) => !DATA_AND_CONTENT.some((pattern) => pattern.test(text)));
      return [...new Set(texts)];
    }
    async function everyScreen(): Promise<string[]> {
      const { container } = await renderApp();
      const found = explanations(container);
      fireEvent.click(screen.getAllByRole("button", { name: BATTLE_BUTTON })[0]);
      await flush();
      found.push(...explanations(container));
      for (const page of ["Przegląd", "Historia", "Czołgi", "Cele"]) {
        await go(page);
        found.push(...explanations(container));
      }
      await go("Historia");
      await showBattles();
      found.push(...explanations(container));
      return [...new Set(found)];
    }

    it("shows labels, numbers, units and short captions, no explaining sentences", async () => {
      mocks.recap.mockImplementation((kind: string) =>
        Promise.resolve(kind === "battle" ? fx.battleRecap() : fx.sessionRecap()),
      );
      mocks.snapshot.mockResolvedValue(fx.snapshot({ activeChallenge: fx.activeChallenge() }));
      expect(
        (await everyScreen()).filter(
          (text) => !ALLOWED_EXPLANATIONS.some((pattern) => pattern.test(text)),
        ),
      ).toEqual([]);
    });

    it("leads from a '?' straight to its entry in 'Jak to działa'", async () => {
      await renderApp();
      await go("Czołgi");
      fireEvent.click(screen.getByRole("button", { name: "Jak to działa: Na tle graczy" }));
      await flush();
      expect(screen.getByRole("heading", { name: "Ustawienia", level: 1 })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Na tle graczy" })).toHaveAttribute(
        "aria-expanded",
        "true",
      );
      expect(screen.getByRole("button", { name: "Twoja średnia" })).toHaveAttribute(
        "aria-expanded",
        "false",
      );
    });

    it("puts a '?' by the numbers that may raise a question, on every screen that has them", async () => {
      const help = (name: string) =>
        screen.getAllByRole("button", { name: `Jak to działa: ${name}` }).length;
      await renderApp();
      await go("Czołgi");
      expect(help("Na tle graczy")).toBe(1);
    });

    it("keeps in 'Jak to działa' what left the screens", async () => {
      await renderApp();
      await go("Ustawienia");
      await openTab("O aplikacji");
      const open = (title: string) => {
        const button = screen.getByRole("button", { name: title });
        fireEvent.click(button);
        return document.getElementById(button.getAttribute("aria-controls")!)!;
      };
      const battles = open("Które bitwy się liczą");
      expect(battles).toHaveTextContent(/Jednostronny przebieg to tylko kontekst/u);
      const average = open("Twoja średnia");
      expect(average).toHaveTextContent(/obrażenia w kolejnych bitwach, najwyżej 60/u);
      expect(average).toHaveTextContent(/Twoja mediana z 4 tygodni plus 5 punktów/u);
      expect(average).toHaveTextContent(/Twoja średnia z 4 tygodni plus 10%/u);
      expect(average).toHaveTextContent(/Wygrane: tylko kontekst, nigdy cel/u);
      expect(average).toHaveTextContent(/bezpośrednim trafieniem i penetracją/u);
    });
  });
});

/** Spec 34 ("Damast"): the plate of an ended session, forged once, never during a session. */
describe("Damast (spec 34)", () => {
  beforeEach(() => {
    // jsdom has no canvas: a still plate draws into this stand-in (no WebGL2 here).
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(((kind: string) =>
      kind === "2d"
        ? {
            createImageData: (width: number, height: number) => ({
              data: new Uint8ClampedArray(width * height * 4),
            }),
            putImageData: () => {},
          }
        : null) as never);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
  const HOUR = 3_600_000;
  /** The last session has ended; no session runs. */
  function endedSession() {
    mocks.snapshot.mockResolvedValue(
      fx.snapshot({
        activeSession: null,
        recentSessions: [
          fx.session({ id: "session-0", status: "ended", startedAt: fx.NOW - 24 * HOUR }),
        ],
      }),
    );
    const summary = fx.summary();
    mocks.sessionSummary.mockResolvedValue({
      ...summary,
      session: { ...summary.session, id: "session-0", status: "ended" },
    });
  }
  async function openEnded() {
    endedSession();
    const rendered = await renderApp();
    await go("Sesja");
    return rendered;
  }

  it("shows no plate while the session runs", async () => {
    const { container } = await renderApp();
    // The running session's data is read for its temperature only; no plate, no tile.
    expect(container.querySelector(".damast, .damast-plate")).toBeNull();
    expect(mocks.damastTile).not.toHaveBeenCalled();
    expect(damastEngine.renderStill).not.toHaveBeenCalled();
  });

  it("gives a session one temperature: on Session, Overview, the thermogram and its plate", async () => {
    // Author's decision after E14: the Damast temperature everywhere. The damage comparison says
    // +18% warmer on purpose; the plate's mean r says cooler, and so must every place.
    const cooler = fx.coolerDamast("session-0");
    const expected = damastStats(cooler).heat!;
    expect(expected.temperature).toBe("cooler");
    expect(fx.comparison().vehicles.length).toBeGreaterThan(0);
    mocks.damastSession.mockImplementation((id: string) =>
      Promise.resolve({ ...cooler, session: { ...cooler.session, id } }),
    );
    mocks.damastSessions.mockResolvedValue(fx.damastPage([cooler]));
    endedSession();
    const { container } = await renderApp();
    // Session and Overview: the dot by the temperature word on the plate (spec 36 B8).
    await go("Sesja");
    // Session says it in words with a dot (spec 38, 2A); the background shows the rest.
    expect(container.querySelector(".head .temp")).toHaveTextContent("chłodniej niż zwykle");
    await go("Przegląd");
    expect(container.querySelector(".session-slab .temp")).toHaveTextContent(
      "chłodniej niż zwykle",
    );
    await go("Historia");
    expect(container.querySelector(".thermo-bar")).toHaveAccessibleName(/chłodniej niż zwykle/u);
    expect(container.querySelector(".thermo-bar")).toHaveAttribute("data-side", "down");
    expect(container.querySelector(".damast-tile")).toHaveTextContent(/chłodniej$/u);
    // The damage against the own average stays on Session as its own number.
    await go("Sesja");
    expect(container.querySelector(".head-numbers")).toHaveTextContent(/\+18%\s*wobec średniej/u);
  });

  it("names one best battle on Session: the highest r", async () => {
    // battle-3 (Test Valley, 2 930) gets the highest r; the most damage stays with battle-8.
    mocks.damastSession.mockImplementation((id: string) =>
      Promise.resolve(fx.damastWithBest(3, id)),
    );
    const { container } = await openEnded();
    const hot = [...container.querySelectorAll(".battle")].filter((item) =>
      item.querySelector("[data-hot]"),
    );
    expect(hot).toHaveLength(1);
    expect(plain(hot[0].getAttribute("aria-label")!)).toMatch(
      /^Najlepsza · wygrana, 2 930 obrażeń, Test Valley/u,
    );
  });

  it("shows a plate forged before as finished, without drawing its tile again", async () => {
    const { container } = await openEnded();
    expect(container.querySelector(".damast-plate")).toHaveAttribute("data-state", "ready");
    expect(mocks.putDamastTile).not.toHaveBeenCalled();
  });

  it("keeps a new plate in the cache once it stands, so it is forged only once", async () => {
    mocks.damastTile.mockResolvedValue(new ArrayBuffer(0));
    // Another session's data than in the other tests: a tile key of its own.
    const other = fx.damastSessions(1, 7)[0];
    mocks.damastSession.mockImplementation((id: string) =>
      Promise.resolve({ ...other, session: { ...other.session, id } }),
    );
    const { container } = await openEnded();
    await flush();
    expect(container.querySelector(".damast-plate")).toHaveAttribute("data-state", "ready");
    expect(mocks.putDamastTile).toHaveBeenCalledTimes(1);
    expect(mocks.putDamastTile.mock.calls[0][0]).toBe("damast-1");
    expect(mocks.putDamastTile.mock.calls[0][1]).toMatch(/^[0-9a-f]{32}$/);
  });
});

describe("the tank filter as a combobox (spec 35 D17)", () => {
  it("filters History by a tank chosen with the keyboard", async () => {
    await renderApp();
    await go("Historia");
    await showBattles();
    const input = screen.getByRole("combobox", { name: "Czołg" });
    fireEvent.change(input, { target: { value: "brav" } });
    expect(
      within(screen.getByRole("listbox", { name: "Czołg" }))
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual(["Bravo średni X"]);
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "Enter" });
    await flush();
    expect(input).toHaveValue("Bravo");
    expect(mocks.battleHistory).toHaveBeenLastCalledWith(
      expect.objectContaining({ vehicleId: 102 }),
    );
  });
});

describe("Jak to działa opens and closes on a transition (spec 35 D18)", () => {
  it("keeps every entry's body in place, open or inert", async () => {
    const { container } = await renderApp();
    await go("Ustawienia");
    await openTab("O aplikacji");
    const bodies = Array.from(container.querySelectorAll<HTMLElement>(".how-body"));
    expect(bodies.length).toBeGreaterThan(3);
    for (const body of bodies) {
      expect(body).not.toHaveAttribute("hidden");
      expect(body).toHaveAttribute("data-open", "false");
      expect(body).toHaveAttribute("inert");
    }
    fireEvent.click(screen.getByRole("button", { name: "Które bitwy się liczą" }));
    const open = bodies.filter((body) => body.getAttribute("data-open") === "true");
    expect(open).toHaveLength(1);
    expect(open[0]).not.toHaveAttribute("inert");
  });
});

/** The text a sighted player reads: without what only readers get (`visually-hidden`). */
function visibleText(root: Element): string {
  return [root, ...root.querySelectorAll("*")]
    .filter((element) => !element.closest(".visually-hidden"))
    .flatMap((element) => [...element.childNodes])
    .filter((node) => node.nodeType === Node.TEXT_NODE)
    .map((node) => node.textContent ?? "")
    .join(" ");
}

describe("rc.5: no more 'Otwórz' (spec 36 B7)", () => {
  describe("the card is the target", () => {
    it("has no text link on the screen and nothing that says 'Otwórz'", async () => {
      const { container } = await renderApp();
      await go("Przegląd");
      expect(container.querySelector("main button.link")).toBeNull();
      expect(visibleText(container.querySelector("main")!)).not.toMatch(/Otwórz|Wszystkie czołgi/u);
    });
  });
});

describe("rc.5: no summary cards on Session and Battle (author, 2026-12-03)", () => {
  /** Sections of the open screen that show nothing, and headings with nothing under them. */
  function emptyPlaces(container: HTMLElement): string[] {
    const found: string[] = [];
    for (const section of container.querySelectorAll<HTMLElement>("main section, main .card")) {
      const shows =
        (section.textContent ?? "").trim() !== "" || section.querySelector("canvas, img, svg");
      if (!shows) found.push(`empty: ${section.className}`);
      const heading = section.querySelector(":scope > h2, :scope > .card-head h2");
      if (heading && section.children.length === 1 && section.firstElementChild === heading)
        found.push(`heading alone: ${heading.textContent}`);
    }
    return found;
  }

  beforeEach(() => {
    mocks.recap.mockImplementation((kind: string) =>
      Promise.resolve(kind === "battle" ? fx.battleRecap() : fx.sessionRecap()),
    );
  });

  it("shows no summary on Battle and asks the backend for none", async () => {
    const { container } = await renderApp();
    await go("Sesja");
    fireEvent.click(container.querySelector<HTMLElement>(".battle")!);
    await flush();
    expect(screen.getByRole("heading", { level: 1, name: /na mapie/u })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: /Podsumowanie/u })).toBeNull();
    expect(container.querySelector(".recap")).toBeNull();
    expect(mocks.recap).not.toHaveBeenCalled();
    expect(emptyPlaces(container)).toEqual([]);
  });

  it("has no summaries in English either, and no entry about them in 'Jak to działa'", async () => {
    await renderApp("en");
    expect(screen.queryByRole("region", { name: /summary/iu })).toBeNull();
    cleanup();
    await renderApp();
    await go("Ustawienia");
    await openTab("O aplikacji");
    expect(screen.queryByRole("button", { name: "Podsumowania" })).toBeNull();
    expect(screen.getByRole("button", { name: "Temperatura (żar i chłód)" })).toBeInTheDocument();
  });

  it("keeps the templates of spec 30 in the code: they still make sentences from the facts", () => {
    const recap = fx.sessionRecap();
    if (recap.kind !== "session") throw new Error("the fixture is a session summary");
    const sentences = sessionSentences(recap, {
      address: "neutral",
      tank: (_key, name) => name ?? "—",
    });
    expect(sentences.length).toBeGreaterThanOrEqual(3);
  });
});

describe("rc.5: what 'Jak to działa' says about a battle (author, 2026-12-03)", () => {
  it.each([
    [
      "pl",
      "Ustawienia",
      "Temperatura (żar i chłód)",
      "W trakcie bitwy aplikacja nie czyta powtórki. Wyniki pojawiają się po jej zakończeniu.",
    ],
    [
      "en",
      "Settings",
      "Temperature (ember and frost)",
      "During a battle the app does not read the replay. The results appear after it ends.",
    ],
  ] as const)("says it in %s", async (language, settings, entry, sentence) => {
    await renderApp(language);
    await go(settings);
    await openTab(language === "pl" ? "O aplikacji" : "About");
    const button = screen.getByRole("button", { name: entry });
    fireEvent.click(button);
    await flush();
    const body = document.getElementById(button.getAttribute("aria-controls")!)!;
    expect(body.textContent).toContain(sentence);
    expect(body.textContent).not.toMatch(/Nic nie rusza się w trakcie bitwy|Nothing moves during/u);
  });
});
