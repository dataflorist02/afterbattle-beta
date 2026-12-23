/** History in the layout of 1.1 (spec 38, stage 3): the tabs, the thermogram, plates and rows. */
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LiveStore } from "../features/live/store";
import { resetTiles } from "../features/damast/tiles";
import { LanguageProvider } from "../i18n/language";
import { answer, calls, resetBackend } from "../test/backend";
import * as fx from "../test/fixtures";
import { plain } from "../test/text";
import type { DamastSession, Language } from "../types";

vi.mock("../api", async (original) => {
  const { mockApi } = await import("../test/backend");
  return mockApi(await original<{ api: object }>());
});
vi.mock("../features/damast/engine", () => ({
  renderStill: async (_plate: unknown, width: number, height: number, output: string) =>
    output === "pixels"
      ? { id: 1, pixels: new Uint8ClampedArray(width * height * 4) }
      : { id: 1, bytes: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]).buffer },
}));
const { App } = await import("./App");

const HOUR = 3_600_000;
const flush = async () => {
  for (let index = 0; index < 12; index++) await act(async () => Promise.resolve());
};
const open = async (tab: "sessions" | "battles" = "sessions", language: Language = "pl") => {
  const view = render(
    <LanguageProvider initial={language}>
      <App />
    </LanguageProvider>,
  );
  await flush();
  fireEvent.click(screen.getByRole("button", { name: language === "pl" ? "Historia" : "History" }));
  await flush();
  if (tab === "battles") {
    fireEvent.click(screen.getByRole("tab", { name: language === "pl" ? "Bitwy" : "Battles" }));
    await flush();
  }
  return view;
};
const pairs = (container: Element, selector: string) =>
  [...container.querySelectorAll(selector)].map((item) =>
    [...item.children].map((part) => plain(part.textContent ?? "")),
  );
const texts = (container: Element, selector: string) =>
  [...container.querySelectorAll(selector)].map((item) => plain(item.textContent ?? ""));
/** `count` ended sessions, newest first; the ones at `cool` are cooler than usual. */
function sessions(count: number, cool: readonly number[] = []): DamastSession[] {
  return fx.damastSessions(count).map((item, index) => ({
    ...item,
    averageDamage: 2_000 + index * 10,
    reference: cool.includes(index) ? { ...item.reference, wn8: 3_200 } : item.reference,
  }));
}
function paged(all: DamastSession[]) {
  answer("damastSessions", (cursor: unknown, limit: unknown) => {
    const id = (cursor as { sessionId: string } | null)?.sessionId;
    const from = id ? all.findIndex((item) => item.session.id === id) + 1 : 0;
    const to = from + (limit as number);
    return fx.damastPage(all.slice(from, to), to < all.length);
  });
}
const pickMap = async (name: RegExp | string) => {
  const input = screen.getByRole("combobox", { name: "Mapa" });
  fireEvent.click(input);
  fireEvent.click(
    within(screen.getByRole("listbox", { name: "Mapa" })).getByRole("option", { name }),
  );
  await flush();
};

beforeEach(() => {
  resetBackend();
  resetTiles();
  let urls = 0;
  Object.assign(URL, { createObjectURL: () => `blob:plate-${++urls}` });
  paged(sessions(5, [1]));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("History: the tabs", () => {
  it("has its views as the title and moves between them with the keyboard", async () => {
    await open();
    expect(screen.getByRole("heading", { level: 1, name: "Historia" })).toBeInTheDocument();
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual(["Sesje", "Bitwy"]);
    expect(tabs.map((tab) => tab.getAttribute("aria-selected"))).toEqual(["true", "false"]);
    expect(tabs.map((tab) => tab.tabIndex)).toEqual([0, -1]);
    tabs[0].focus();
    fireEvent.keyDown(tabs[0], { key: "ArrowRight" });
    await flush();
    expect(screen.getByRole("tab", { name: "Bitwy" })).toHaveFocus();
    expect(screen.getByRole("tab", { name: "Bitwy" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel", { name: "Bitwy" })).toBeInTheDocument();
    fireEvent.keyDown(document.activeElement!, { key: "ArrowRight" });
    await flush();
    expect(screen.getByRole("tab", { name: "Sesje" })).toHaveFocus();
  });

  it("keeps the background as usual", async () => {
    const show = vi.spyOn(LiveStore.prototype, "show");
    await open();
    expect(show.mock.calls.at(-1)?.[0]?.share).toBe("none");
  });

  it("comes back from a battle to the battles", async () => {
    const { container } = await open("battles");
    fireEvent.click(container.querySelector(".hrow")!);
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "Wróć" }));
    await flush();
    expect(screen.getByRole("tab", { name: "Bitwy" })).toHaveAttribute("aria-selected", "true");
  });
});

describe("History: sessions", () => {
  it("counts this year's sessions and the warmer ones of those shown", async () => {
    vi.setSystemTime(new Date(2026, 10, 25, 20));
    const { container } = await open();
    expect(calls).toContainEqual(["historyTotals", [null, null, new Date(2026, 0, 1).getTime()]]);
    expect(pairs(container, ".hero")).toEqual([["2", "sesje w tym roku"]]);
    expect(pairs(container, ".head-numbers > div")).toEqual([
      ["6,0", "bitwy na sesję"],
      ["2 702", "średnie obrażenia"],
      ["4 z 5", "ostatnich cieplejszych"],
    ]);
  });

  it("draws 60 sessions as bars, warmer up and cooler down, oldest on the left", async () => {
    paged(sessions(80, [0]));
    const { container } = await open();
    expect(calls).toContainEqual(["damastSessions", [null, 60]]);
    const bars = [...container.querySelectorAll<HTMLElement>(".thermo-bar")];
    expect(bars).toHaveLength(60);
    expect(bars.at(-1)?.dataset.side).toBe("down");
    expect(bars[0].dataset.side).toBe("up");
    for (const bar of bars) {
      const height = parseFloat(bar.querySelector<HTMLElement>("span")!.style.height);
      expect(height).toBeGreaterThanOrEqual(3);
      expect(height).toBeLessThanOrEqual(64);
    }
    expect(texts(container, ".thermo-ends > [data-end]")).toEqual(["60 sesji temu", "ostatnia"]);
  });

  it("reads a bar under the pointer and with the arrows; a click opens the session", async () => {
    vi.setSystemTime(new Date(2026, 10, 25, 20));
    const { container } = await open();
    const bars = [...container.querySelectorAll<HTMLElement>(".thermo-bar")];
    // One stop of the Tab key for the whole chart: the latest session.
    expect(bars.map((bar) => bar.tabIndex)).toEqual([-1, -1, -1, -1, 0]);
    expect(plain(bars[4].getAttribute("aria-label")!)).toMatch(
      /^11 listopada, 9 bitew, cieplej niż zwykle, \+\d+%$/u,
    );
    const reading = () => plain(container.querySelector(".thermo-reading")?.textContent ?? "");
    expect(reading()).toBe("");
    fireEvent.pointerEnter(bars[3]);
    expect(reading()).toMatch(/^10 listopada, 9 bitew, chłodniej niż zwykle, [−-]\d+%$/u);
    fireEvent.pointerLeave(container.querySelector(".thermo")!);
    expect(reading()).toBe("");
    act(() => bars[4].focus());
    fireEvent.keyDown(bars[4], { key: "ArrowLeft" });
    expect(bars[3]).toHaveFocus();
    expect(reading()).toMatch(/^10 listopada/u);
    fireEvent.keyDown(bars[3], { key: "Home" });
    expect(bars[0]).toHaveFocus();
    fireEvent.click(bars[0]);
    await flush();
    expect(calls).toContainEqual(["sessionSummary", ["session-d4"]]);
  });

  it("shows plates with the day, the battles, the average and the temperature; the warmest glows", async () => {
    vi.setSystemTime(new Date(2026, 10, 25, 20));
    const all = sessions(5, [1]);
    all[2] = { ...all[2], reference: { ...all[2].reference, wn8: 900 } };
    paged(all);
    const { container } = await open();
    const plates = [...container.querySelectorAll<HTMLElement>(".damast-tile")];
    expect(plates).toHaveLength(5);
    expect(
      [...plates[1].querySelectorAll("[data-part]")].map((part) => plain(part.textContent!)),
    ).toEqual(["10 listopada", "2 010", "9 bitew", "chłodniej"]);
    expect(plates[0].querySelector("img")).toHaveAttribute("loading", "lazy");
    expect(plates.map((plate) => plate.querySelectorAll(".glow").length)).toEqual([0, 0, 1, 0, 0]);
    expect(plates[0].textContent).not.toMatch(/WN8/u);
    expect(container.querySelector(".damast-dot, .card")).toBeNull();
    fireEvent.click(plates[1]);
    await flush();
    expect(calls).toContainEqual(["sessionSummary", ["session-d1"]]);
  });

  it("shows twelve plates, then twelve more, older pages too", async () => {
    paged(sessions(70));
    const { container } = await open();
    const count = () => container.querySelectorAll(".damast-tile").length;
    expect(count()).toBe(12);
    for (let index = 0; index < 4; index++) {
      fireEvent.click(screen.getByRole("button", { name: "Pokaż starsze" }));
      await flush();
    }
    expect(count()).toBe(60);
    expect(calls.filter(([name]) => name === "damastSessions")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Pokaż starsze" }));
    await flush();
    expect(count()).toBe(70);
    expect(screen.queryByRole("button", { name: "Pokaż starsze" })).toBeNull();
    // The chart keeps its sixty.
    expect(container.querySelectorAll(".thermo-bar")).toHaveLength(60);
  });

  it("takes plates from the cache and draws a missing one once", async () => {
    let missing = true;
    answer("damastTile", () => {
      if (!missing) return new Uint8Array([0xff, 0xd8, 0xff, 0xd9]).buffer;
      missing = false;
      return new ArrayBuffer(0);
    });
    const { container } = await open();
    await flush();
    expect(container.querySelectorAll("img.damast-tile-image")).toHaveLength(5);
    expect(calls.filter(([name]) => name === "damastTile")).toHaveLength(5);
    expect(calls.filter(([name]) => name === "putDamastTile")).toHaveLength(1);
  });

  it("speaks English", async () => {
    const { container } = await open("sessions", "en");
    expect(pairs(container, ".hero")).toEqual([["2", "sessions this year"]]);
    expect(texts(container, ".thermo-ends > [data-end]")).toEqual(["5 sessions ago", "latest"]);
  });
});

describe("History: battles", () => {
  it("counts the head from every battle of the year, then from the filters", async () => {
    vi.setSystemTime(new Date(2026, 10, 25, 20));
    answer("historyTotals", (_tank: unknown, map: unknown) =>
      map ? fx.historyTotals(fx.historyPage(3).items) : fx.historyTotals(undefined, true, 1_017),
    );
    const { container } = await open("battles");
    expect(pairs(container, ".hero")).toEqual([["1 017", "bitew w tym roku"]]);
    expect(pairs(container, ".head-numbers > div")).toEqual([
      ["54%", "wygranych"],
      ["2 702", "średnie obrażenia"],
      ["659", "średnia asysta"],
      ["2 218", "WN8"],
    ]);
    await pickMap("Test Valley");
    expect(calls).toContainEqual(["historyTotals", [null, "91_test_valley", null]]);
    expect(pairs(container, ".hero")).toEqual([["3", "bitwy po filtrach"]]);
    fireEvent.click(screen.getByRole("button", { name: "Wyczyść filtry" }));
    await flush();
    expect(pairs(container, ".hero")).toEqual([["1 017", "bitew w tym roku"]]);
    expect(screen.getByRole("combobox", { name: "Mapa" })).toHaveValue("wszystkie");
  });

  it("filters the map with the same searchable list as the tank", async () => {
    await open("battles");
    const input = screen.getByRole("combobox", { name: "Mapa" });
    expect(input).toHaveValue("wszystkie");
    fireEvent.change(input, { target: { value: "valley" } });
    const list = screen.getByRole("listbox", { name: "Mapa" });
    expect(
      within(list)
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual(["Test Valley"]);
    fireEvent.change(input, { target: { value: "nowhere" } });
    expect(list).toHaveTextContent("Brak mapy o tej nazwie");
    fireEvent.change(input, { target: { value: "valley" } });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "Enter" });
    await flush();
    expect(calls).toContainEqual([
      "battleHistory",
      [expect.objectContaining({ mapKey: "91_test_valley", vehicleId: null })],
    ]);
  });

  it("groups rows by day with the day's battles and average", async () => {
    const page = fx.historyPage(3);
    const noon = new Date().setHours(12, 0, 0, 0);
    page.items = page.items.map((item, index) => ({
      ...item,
      battleTime: noon - (index === 2 ? 24 * HOUR : index * 60_000),
    }));
    answer("battleHistory", () => page);
    answer("historyTotals", () => fx.historyTotals(page.items));
    const { container } = await open("battles");
    expect(pairs(container, ".day-header")).toEqual([
      ["dziś", "2 bitwy", expect.stringMatching(/^\d \d{3} średnio$/u)],
      ["wczoraj", "1 bitwa", expect.stringMatching(/^\d \d{3} średnio$/u)],
    ]);
  });

  it("writes a row: the result, the damage as a bar and a number, tank, map, assist, life, time", async () => {
    const page = fx.historyPage(3);
    const [a, b, c] = page.items;
    page.items = [
      { ...a, outcome: "victory", damage: 2_000, survived: true, lifeTimeSeconds: 600 },
      { ...b, outcome: "defeat", damage: 4_000, survived: false, lifeTimeSeconds: 394 },
      { ...c, outcome: "defeat", damage: 1_000, survived: false, lifeTimeSeconds: null },
    ];
    answer("battleHistory", () => page);
    answer("historyTotals", () => ({ ...fx.historyTotals(page.items), highestDamage: 5_000 }));
    const { container } = await open("battles");
    const rows = [...container.querySelectorAll<HTMLElement>(".hrow")];
    expect(texts(container, ".hrow-head > *").filter(Boolean)).toEqual([
      "obrażenia",
      "czołg",
      "mapa",
      "asysta",
      "czas życia",
      "godzina",
    ]);
    expect(rows.map((row) => plain(row.querySelector(".hrow-life")!.textContent!))).toEqual([
      "ocalał",
      "6:34",
      "—",
    ]);
    // The scale is the highest damage of every match, 78% of the column.
    expect(rows.map((row) => row.querySelector<HTMLElement>(".hrow-bar")!.style.width)).toEqual([
      "31.2%",
      "62.4%",
      "15.6%",
    ]);
    expect(rows.map((row) => row.querySelector(".result-dot")!.hasAttribute("data-win"))).toEqual([
      true,
      false,
      false,
    ]);
    // The record of the rows shown is the one hot spot; a reader hears the result in words.
    expect(rows.map((row) => row.querySelectorAll(".glow").length)).toEqual([0, 1, 0]);
    expect(plain(rows[1].getAttribute("aria-label")!)).toMatch(/^Porażka, 4 000 obrażeń/u);
    expect(rows[0].querySelector(".vehicle-image, img, [role=img]")).not.toBeNull();
    expect(container.querySelector(".map-backdrop, .open-hint, .card")).toBeNull();
  });

  it("colours the end of a bar by the own average on the tank", async () => {
    const tanks = fx.overview(2);
    tanks.vehicles.forEach((tank, index) => {
      tank.vehicleId = 101 + index;
      tank.averageDamage = 3_000;
    });
    answer("vehicleHistoryOverview", () => tanks);
    const { container } = await open("battles");
    const temperatures = [...container.querySelectorAll<HTMLElement>(".hrow-bar")].map(
      (bar) => bar.dataset.temp,
    );
    expect(new Set(temperatures)).toEqual(new Set(["warmer", "usual", "cooler"]));
  });

  it("says that no battle matches and clears the filters", async () => {
    answer("battleHistory", (filter: unknown) =>
      (filter as { mapKey: string | null }).mapKey
        ? { items: [], nextCursor: null }
        : fx.historyPage(),
    );
    answer("historyTotals", (_tank: unknown, map: unknown) =>
      map ? { ...fx.historyTotals([]), maps: fx.historyTotals().maps } : fx.historyTotals(),
    );
    const { container } = await open("battles");
    await pickMap("Test Valley");
    expect(container).toHaveTextContent("Żadna bitwa nie pasuje do tych filtrów.");
    expect(pairs(container, ".hero")).toEqual([["0", "bitew po filtrach"]]);
    fireEvent.click(screen.getByRole("button", { name: "Wyczyść filtry" }));
    await flush();
    expect(container.querySelectorAll(".hrow")).toHaveLength(12);
  });

  it("loads older battles under the ones shown and keeps them when that fails", async () => {
    let broken = true;
    answer("battleHistory", (filter: unknown) => {
      const { cursor } = filter as { cursor: unknown };
      if (!cursor) return { ...fx.historyPage(6), nextCursor: { battleTime: 1, battleId: "x" } };
      if (broken) return Promise.reject({ code: "database_error" });
      const more = fx.historyPage(9);
      return { ...more, items: more.items.slice(6) };
    });
    const { container } = await open("battles");
    fireEvent.click(screen.getByRole("button", { name: "Pokaż starsze" }));
    await flush();
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(container.querySelectorAll(".hrow")).toHaveLength(6);
    broken = false;
    fireEvent.click(screen.getByRole("button", { name: "Pokaż starsze" }));
    await flush();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(container.querySelectorAll(".hrow")).toHaveLength(9);
  });

  it("filters by a tank, with its class in the list, and says when the tanks did not load", async () => {
    let broken = true;
    answer("vehicleHistoryOverview", () =>
      broken ? Promise.reject({ code: "database_error" }) : fx.overview(),
    );
    const { container } = await open("battles");
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Nie udało się wczytać listy czołgów do filtra.",
    );
    expect(container.querySelectorAll(".hrow").length).toBeGreaterThan(0);
    broken = false;
    fireEvent.click(screen.getByRole("button", { name: "Spróbuj ponownie" }));
    await flush();
    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.change(screen.getByRole("combobox", { name: "Czołg" }), {
      target: { value: "brav" },
    });
    const [option] = within(screen.getByRole("listbox", { name: "Czołg" })).getAllByRole("option");
    expect([...option.children].map((part) => part.textContent?.trim())).toEqual([
      "Bravo",
      "średni X",
    ]);
  });

  it("shows no WN8 without XVM data", async () => {
    answer("snapshot", () =>
      fx.snapshot({ advancedStatus: { xvmEnabled: false, xvmLastUpdatedAt: null } }),
    );
    answer("historyTotals", () => fx.historyTotals(undefined, false));
    const { container } = await open("battles");
    expect(pairs(container, ".head-numbers > div").map(([, label]) => label)).toEqual([
      "wygranych",
      "średnie obrażenia",
      "średnia asysta",
    ]);
    expect(container.querySelector(".head-note")).toHaveTextContent("WN8 wyłączone");
  });
});

describe("History: states", () => {
  it.each(["sessions", "battles"] as const)("keeps the place of %s while loading", async (tab) => {
    answer("historyTotals", () => new Promise(() => {}));
    const { container } = await open(tab);
    expect(screen.getAllByRole("tab")).toHaveLength(2);
    expect(container.querySelector(".outline-hero")).not.toBeNull();
    expect(container.querySelectorAll(".outline").length).toBeGreaterThan(5);
  });

  it.each(["sessions", "battles"] as const)("shows one error of %s, then loads", async (tab) => {
    let broken = true;
    const failing = (value: () => unknown) => () =>
      broken ? Promise.reject({ code: "database_error" }) : value();
    answer(
      "historyTotals",
      failing(() => fx.historyTotals()),
    );
    answer(
      "damastSessions",
      failing(() => fx.damastPage(sessions(3))),
    );
    answer(
      "battleHistory",
      failing(() => fx.historyPage()),
    );
    const { container } = await open(tab);
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    broken = false;
    fireEvent.click(screen.getByRole("button", { name: "Spróbuj ponownie" }));
    await flush();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(container.querySelector(".hero")).not.toBeNull();
  });

  it("asks for the replays when there is nothing yet, and says when they are being read", async () => {
    answer("historyTotals", () => fx.historyTotals([]));
    answer("damastSessions", () => fx.damastPage([]));
    answer("battleHistory", () => ({ items: [], nextCursor: null }));
    const { container } = await open();
    expect(container.querySelector(".hero, .thermo")).toBeNull();
    expect(texts(container, ".screen-state > p")).toEqual([
      "Zagraj bitwę losową, a sesje pojawią się tu same.",
    ]);
    fireEvent.click(screen.getByRole("tab", { name: "Bitwy" }));
    await flush();
    expect(texts(container, ".screen-state > p")).toEqual([
      "Odczytaj powtórki z folderu gry, a historia wypełni się sama.",
    ]);
    expect(screen.queryByRole("combobox")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Odczytaj wszystkie powtórki" }));
    await flush();
    expect(calls).toContainEqual(["startImport", []]);
    cleanup();
    const base = fx.snapshot();
    answer("snapshot", () =>
      fx.snapshot({
        sourceStatus: { ...base.sourceStatus, importProgress: { done: 300, total: 2_000 } },
      }),
    );
    const { container: filling } = await open("battles");
    expect(filling).toHaveTextContent("Historia wypełnia się z plików powtórek.");
    expect(screen.queryByRole("button", { name: "Odczytaj wszystkie powtórki" })).toBeNull();
  });
});
