/** Battle with its timeline (spec 38, stage 4): the head, the 30 lines, the time, the facts. */
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "../i18n/language";
import { playedBattles } from "../lib/timeline";
import { answer, calls, emit, resetBackend } from "../test/backend";
import * as fx from "../test/fixtures";
import { plain } from "../test/text";
import type { BattleDetailView, Language } from "../types";

vi.mock("../api", async (original) => {
  const { mockApi } = await import("../test/backend");
  return mockApi(await original<{ api: object }>());
});
const { App } = await import("./App");

const flush = async () => {
  for (let index = 0; index < 12; index++) await act(async () => Promise.resolve());
};
const made = (name: string) => calls.filter(([method]) => method === name);
const press = async (name: string | RegExp) => {
  fireEvent.click(screen.getByRole("button", { name }));
  await flush();
};
/** Opens battle `index` of the running session from its row. */
const openBattle = async (language: Language = "pl", index = 0) => {
  const view = render(
    <LanguageProvider initial={language}>
      <App />
    </LanguageProvider>,
  );
  await flush();
  fireEvent.click(view.container.querySelectorAll(".battle")[index]);
  await flush();
  return view;
};
/** The battle, without the screen kept behind it. */
const main = () => document.querySelector<HTMLElement>('[data-screen="battle"]')!;
const pairs = (selector: string) =>
  [...main().querySelectorAll(selector)].map((item) =>
    [...item.children].map((part) => plain(part.textContent)),
  );
const row = () => pairs(".head-numbers > div");
const facts = () => pairs(".foot .fact");
const past = () => document.querySelector<HTMLElement>(".timeline-past")!;
const slider = () => screen.getByRole<HTMLInputElement>("slider", { name: "Moment bitwy" });
const seek = (second: number) => fireEvent.input(slider(), { target: { value: String(second) } });
const reduceMotion = () =>
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("reduce"),
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
const detail = (
  battle: Partial<BattleDetailView["view"]["battle"]> = {},
  overrides: Partial<BattleDetailView> = {},
) =>
  fx.battleDetail({
    view: {
      battle: fx.battle(4, {
        outcome: "victory",
        damage: 3084,
        assist: 244,
        durationSeconds: 430,
        survived: false,
        ...battle,
      }),
      feedback: [],
    },
    healthRemaining: 0,
    ...overrides,
  });
const averaging = (average: number) => {
  const tanks = fx.overview(2);
  tanks.vehicles[1].vehicleId = 102;
  tanks.vehicles[1].averageDamage = average;
  return tanks;
};

beforeEach(() => {
  resetBackend();
  playedBattles.clear();
  answer("battleView", detail());
  vi.useFakeTimers({
    toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance", "Date"],
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("the battle at its end", () => {
  beforeEach(reduceMotion);

  it("has the result and the map as its title, its facts, and the damage as the huge number", async () => {
    answer("vehicleHistoryOverview", averaging(2_800));
    await openBattle();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Wygrana na mapie Synthetic Hills",
    );
    const head = [...main().querySelectorAll(".head-facts > span")].map((fact) =>
      plain(fact.textContent),
    );
    expect(head[0]).toMatch(/ \d+:\d\d$/);
    expect(head.slice(1)).toEqual(["7:10", "Bravo", "cieplej niż zwykle"]);
    expect(pairs(".hero")).toEqual([["3 084", "obrażenia"]]);
  });

  it("shows the end of the battle in the row of numbers and four facts under the chart", async () => {
    answer("vehicleHistoryOverview", averaging(2_800));
    await openBattle();
    expect(row()).toEqual([
      ["7:10", "z 7:10"],
      ["15 : 11", "wynik"],
      ["4 na 0", "żyje"],
      ["2", "zniszczenia"],
      ["wygrana", "koniec bitwy"],
    ]);
    expect(facts()).toEqual([
      ["+10%", "wobec średniej"],
      ["244", "asysta"],
      ["2 223", "WN8"],
      ["83%", "celność"],
    ]);
  });

  it("is cooler below the own average", async () => {
    answer("vehicleHistoryOverview", averaging(6_000));
    await openBattle();
    expect(document.querySelector(".head-facts")).toHaveTextContent("chłodniej niż zwykle");
    expect(facts()[0]).toEqual(["−49%", "wobec średniej"]);
  });

  it("writes the battle's year only when it is not this year (author, 25.11)", async () => {
    vi.setSystemTime(new Date(2026, 10, 25, 20));
    const when = () => plain(document.querySelector(".head-facts > span")!.textContent);
    await openBattle();
    expect(when()).toMatch(/^12 listopada \d+:\d+$/);
    cleanup();
    vi.setSystemTime(new Date(2027, 0, 10, 20));
    await openBattle();
    expect(when()).toMatch(/^12 listopada 2026 \d+:\d+$/);
  });

  it.each([
    ["defeat", "porażka"],
    ["draw", "remis"],
    ["unknown", "—"],
  ] as const)("says how it ended: %s", async (outcome, word) => {
    answer("battleView", detail({ outcome }));
    await openBattle();
    expect(row()[4]).toEqual([word, "koniec bitwy"]);
  });

  it("draws 15 lines over the axis and 15 under it, as long as each tank lived", async () => {
    await openBattle();
    const lines = [...past().querySelectorAll<HTMLElement>(".timeline-line")];
    expect(lines).toHaveLength(30);
    expect(lines.filter((line) => line.dataset.side === "own")).toHaveLength(15);
    const player = lines.filter((line) => line.dataset.kind === "player");
    expect(player).toHaveLength(1);
    expect(parseFloat(player[0].style.width)).toBeCloseTo((266 / 430) * 100, 1);
    expect(player[0].dataset.weight).toBe("3");
    expect(lines.filter((line) => line.style.width === "100%")).toHaveLength(5);
    expect(lines.filter((line) => line.dataset.kind === "killer")).toHaveLength(1);
    // Two victims and the tank that destroyed the player are joined with the player's line.
    expect(past().querySelectorAll('.timeline-link[data-kind="victim"]')).toHaveLength(2);
    expect(past().querySelectorAll('.timeline-link[data-kind="killer"]')).toHaveLength(1);
    const words = [...past().querySelectorAll(".timeline-text")].map((text) =>
      plain(text.textContent),
    );
    expect(words).toEqual(
      expect.arrayContaining(["0:00", "6:00", "przełom 4:08", "4 ocalały", "Bravo 4:26, −5 pkt"]),
    );
    expect(words).not.toContain("7:00");
    // The player's line is the one hot spot.
    expect(main().querySelectorAll(".ember-hot, .glow, [data-hot]")).toHaveLength(0);
  });

  it("leaves out what the battle does not have", async () => {
    const timeline = fx.battleTimeline();
    answer(
      "battleTimeline",
      fx.battleTimeline({
        own: timeline.own.map((tank) =>
          tank.isPlayer ? { ...tank, endSeconds: 430, survived: true } : tank,
        ),
        enemy: timeline.enemy.map((tank) => ({
          ...tank,
          destroyedByPlayer: false,
          destroyedPlayer: false,
          tier: null,
          vehicleClass: null,
        })),
        turningPoint: null,
        loss: null,
        victimsKnown: false,
      }),
    );
    answer("stateOdds", { ...fx.stateOdds(), lossPoints: null });
    await openBattle();
    expect(past().querySelectorAll(".timeline-link, .timeline-turn")).toHaveLength(0);
    expect(past().textContent).not.toMatch(/przełom|Bravo|pkt/);
    // When the player destroyed them is not known: the number of the whole battle, said so.
    seek(10);
    expect(row()[3]).toEqual(["2", "zniszczenia w bitwie"]);
  });

  it("says the loss without points when the share did not fall or is not known", async () => {
    answer("stateOdds", { ...fx.stateOdds(), lossPoints: null });
    await openBattle();
    expect(plain(past().textContent)).toMatch(/Bravo 4:26(?!,)/);
  });

  it("describes the whole battle for a screen reader", async () => {
    await openBattle();
    const chart = screen.getByRole("group", { name: /^Przebieg bitwy/ });
    expect(plain(chart.getAttribute("aria-label"))).toBe(
      "Przebieg bitwy. Wynik 15 : 11. Przełom od 4:08 do 5:08. Twój czołg zniszczony po 4:26, zostało 10 na 7. Rewanż po 0:23",
    );
    for (const layer of document.querySelectorAll(".timeline-layer"))
      expect(layer).toHaveAttribute("aria-hidden", "true");
  });

  it("reads a line under the pointer and moves along the lines with the arrows", async () => {
    await openBattle();
    const chart = screen.getByRole("group", { name: /^Przebieg bitwy/ });
    const stops = within(chart).getAllByRole("button");
    expect(stops).toHaveLength(30);
    expect(stops.filter((stop) => stop.tabIndex === 0)).toHaveLength(1);
    const reading = () => plain(document.querySelector(".timeline-reading")!.textContent);
    expect(reading()).toBe("");
    // The one stop of the Tab key is the player's line.
    const player = stops.find((stop) => stop.tabIndex === 0)!;
    act(() => player.focus());
    expect(reading()).toBe("Bravo, Twój czołg, 4:26");
    fireEvent.keyDown(player, { key: "ArrowUp" });
    expect(reading()).toBe("Twoja drużyna, 4:11");
    fireEvent.keyDown(document.activeElement!, { key: "End" });
    expect(reading()).toBe("przeciwnik, 1:21");
    fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
    expect(reading()).toBe("przeciwnik, 1:21");
    fireEvent.keyDown(document.activeElement!, { key: "Home" });
    expect(reading()).toBe("Twoja drużyna, 1:27");
    act(() => (document.activeElement as HTMLElement).blur());
    expect(reading()).toBe("");
    fireEvent.pointerEnter(stops[15 + 3]);
    expect(reading()).toBe("ciężki X, zniszczył Twój czołg, 4:49");
    fireEvent.pointerEnter(stops[15 + 7]);
    expect(reading()).toBe("ciężki X, zniszczony przez Ciebie, 4:21");
    fireEvent.pointerEnter(stops[14]);
    expect(reading()).toBe("Twoja drużyna, ocalał");
    expect(stops[14]).toHaveAccessibleName("Twoja drużyna, ocalał");
  });

  it("shows no other player: no name, no identifier, no exact damage", async () => {
    await openBattle();
    await press("Więcej liczb");
    expect(main().textContent).not.toMatch(/slot|gracz \d|klan|nick/i);
    expect(main().querySelector("table")).toBeNull();
  });

  it("opens the numbers that are left with a click", async () => {
    await openBattle();
    expect(screen.queryByRole("heading", { name: "Twoja bitwa" })).toBeNull();
    expect(made("mapRecord")).toHaveLength(0);
    await press("Więcej liczb");
    const own = screen.getByRole("heading", { name: "Twoja bitwa" }).closest("section")!;
    const numbers = [...own.querySelectorAll("dl > div")].map((line) =>
      [...line.children].map((part) => plain(part.textContent)),
    );
    expect(numbers).toEqual(
      expect.arrayContaining([
        ["stan po stracie", "10 na 7"],
        ["do rewanżu", "0:23"],
        ["kolejność zniszczenia w drużynie", "5."],
        ["trafienia", "15 z 18"],
        ["przebicia", "13"],
        ["wykryte", "3"],
        ["zablokowane", "1 870"],
      ]),
    );
    const teams = screen.getByRole("heading", { name: "Drużyny" }).closest("section")!;
    expect(plain(teams.textContent)).toMatch(/21,7 tys\. : 14,4 tys\./);
    const map = screen.getByRole("heading", { name: "Ty na mapie Synthetic Hills" });
    expect(plain(map.closest("section")!.textContent)).toMatch(/31.*61%.*3 010/);
    await press("Wszystkie bitwy na tej mapie");
    expect(screen.getByRole("combobox", { name: "Mapa" })).toHaveValue("Synthetic Hills");
  });

  it("shows the hit points of a tank that survived", async () => {
    answer("battleView", detail({ survived: true }, { healthRemaining: 312 }));
    await openBattle();
    await press("Więcej liczb");
    const own = screen.getByRole("heading", { name: "Twoja bitwa" }).closest("section")!;
    expect(plain(own.textContent)).toContain("czołg przetrwał · z 1 950312 HP");
  });

  it("goes to the battle before and after it in the session, and back to where it came from", async () => {
    await openBattle();
    await press("Następna");
    expect(made("battleView").at(-1)![1]).toEqual(["battle-5"]);
    await press("Poprzednia");
    expect(made("battleView").at(-1)![1]).toEqual(["battle-3"]);
    await press("Wróć");
    expect(document.querySelector(".battles")).not.toBeNull();
  });

  it("has no way past the first and the last battle", async () => {
    answer("battleView", detail({}, { previousBattleId: null, nextBattleId: null }));
    await openBattle();
    expect(screen.queryByRole("button", { name: "Poprzednia" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Następna" })).toBeNull();
  });

  it("goes back with Esc", async () => {
    await openBattle();
    fireEvent.keyDown(document.body, { key: "Escape" });
    await flush();
    expect(document.querySelector(".battles")).not.toBeNull();
  });

  it("has no WN8 without the WN8 data", async () => {
    answer(
      "battleView",
      detail({}, { wn8: { ...fx.battleDetail().wn8, state: "unavailable", value: null } as never }),
    );
    await openBattle();
    expect(facts().map(([, label]) => label)).toEqual(["wobec średniej", "asysta", "celność"]);
    expect(main().textContent).not.toMatch(/WN8/);
  });

  it("speaks English", async () => {
    await openBattle("en");
    expect(row()).toEqual([
      ["7:10", "of 7:10"],
      ["15 : 11", "score"],
      ["4 v 0", "alive"],
      ["2", "destroyed"],
      ["victory", "end of the battle"],
    ]);
    expect(plain(past().textContent)).toContain("Bravo 4:26, −5 pts");
  });
});

describe("the time of the battle", () => {
  it("plays once on the first visit and stands at the end on the next one", async () => {
    await openBattle();
    expect(row()).toEqual([
      ["0:00", "z 7:10"],
      ["0 : 0", "wynik"],
      ["15 na 15", "żyje"],
      ["0", "zniszczeń"],
      ["52%", "wygranych z takiego stanu, 154 bitwy"],
    ]);
    expect(screen.getByRole("button", { name: "Zatrzymaj" })).toBeInTheDocument();
    act(() => void vi.advanceTimersByTime(3_000));
    expect(row()[0][0]).toMatch(/^3:/);
    act(() => void vi.advanceTimersByTime(3_200));
    expect(row()[4]).toEqual(["wygrana", "koniec bitwy"]);
    expect(screen.getByRole("button", { name: "Odtwórz" })).toBeInTheDocument();
    await press("Wróć");
    fireEvent.click(document.querySelectorAll(".battle")[0]);
    await flush();
    expect(row()[0]).toEqual(["7:10", "z 7:10"]);
    expect(screen.getByRole("button", { name: "Odtwórz" })).toBeInTheDocument();
  });

  it("follows the slider: the row belongs to the second, the past keeps its strength", async () => {
    await openBattle();
    seek(265);
    expect(row().slice(0, 4)).toEqual([
      ["4:25", "z 7:10"],
      ["8 : 4", "wynik"],
      ["11 na 7", "żyje"],
      ["2", "zniszczenia"],
    ]);
    expect(slider()).toHaveAttribute("aria-valuetext", "4:25, żyje 11 na 7");
    seek(266);
    expect(row()[2][0]).toBe("10 na 7");
    expect(slider()).toHaveAttribute("aria-valuetext", "4:26, żyje 10 na 7");
    expect(row()[4]).toEqual(["79%", "wygranych z takiego stanu, 154 bitwy"]);
    expect(screen.getByRole("button", { name: "Dalej" })).toBeInTheDocument();
    const cursor = document.querySelector<HTMLElement>(".timeline-cursor")!;
    expect(cursor.style.transform).toContain(String(266 / 430).slice(0, 6));
    expect(cursor).not.toHaveAttribute("data-end");
    const inner = past().firstElementChild as HTMLElement;
    expect(past().style.transform).toMatch(/^translateX/);
    expect(inner.style.transform).toMatch(/^translateX/);
    seek(430);
    expect(cursor).toHaveAttribute("data-end");
    expect(slider()).toHaveAttribute("step", "1");
    expect([slider().min, slider().max]).toEqual(["0", "430"]);
  });

  it("draws the future in the same places as the past", async () => {
    await openBattle();
    const places = (layer: Element) =>
      [...layer.querySelectorAll<HTMLElement>("[data-place]")].map((item) => item.style.cssText);
    const future = document.querySelector(".timeline-future")!;
    expect(places(future).length).toBeGreaterThan(30);
    expect(places(future)).toEqual(places(past()));
  });

  it("has three names on its button", async () => {
    await openBattle();
    await press("Zatrzymaj");
    act(() => void vi.advanceTimersByTime(500));
    expect(row()[0][0]).toBe("0:00");
    await press("Odtwórz");
    act(() => void vi.advanceTimersByTime(1_000));
    await press("Zatrzymaj");
    const stopped = row()[0][0];
    expect(stopped).not.toBe("0:00");
    await press("Dalej");
    act(() => void vi.advanceTimersByTime(500));
    expect(row()[0][0]).not.toBe(stopped);
  });

  it("stops and goes on with the space bar, unless a control has the focus", async () => {
    await openBattle();
    const space = (target: Element) => fireEvent.keyDown(target, { key: " " });
    expect(space(document.body)).toBe(false);
    expect(screen.getByRole("button", { name: "Odtwórz" })).toBeInTheDocument();
    space(document.body);
    expect(screen.getByRole("button", { name: "Zatrzymaj" })).toBeInTheDocument();
    expect(space(screen.getByRole("button", { name: "Zatrzymaj" }))).toBe(true);
    expect(space(slider())).toBe(true);
    expect(screen.getByRole("button", { name: "Zatrzymaj" })).toBeInTheDocument();
  });

  it("is dragged along the chart", async () => {
    await openBattle();
    const chart = screen.getByRole("group", { name: /^Przebieg bitwy/ });
    chart.getBoundingClientRect = () => ({ left: 100, width: 968 }) as DOMRect;
    // The time takes the width without the margin for the words on the right.
    fireEvent.pointerDown(chart, { clientX: 100 + 430, pointerId: 1, button: 0 });
    expect(row()[0][0]).toBe("3:35");
    fireEvent.pointerMove(chart, { clientX: 100 + 200, pointerId: 1 });
    expect(row()[0][0]).toBe("1:40");
    fireEvent.pointerUp(chart, { pointerId: 1 });
    fireEvent.pointerMove(chart, { clientX: 100 + 700, pointerId: 1 });
    expect(row()[0][0]).toBe("1:40");
    // Enter on a line goes to its end.
    const player = within(chart)
      .getAllByRole("button")
      .find((stop) => stop.tabIndex === 0)!;
    fireEvent.click(player);
    expect(row()[0][0]).toBe("4:26");
  });

  it("says when there are too few such battles, and nothing before they are counted", async () => {
    answer("stateOdds", fx.stateOdds(fx.battleTimeline(), 9));
    await openBattle();
    expect(row()[4]).toEqual(["…", "za mało takich bitew"]);
    cleanup();
    playedBattles.clear();
    answer("stateOdds", () => new Promise(() => {}));
    await openBattle();
    expect(row()[4]).toEqual(["…", "wygranych z takiego stanu"]);
  });

  it("asks for the own battles after the screen is there, and again after a new battle", async () => {
    await openBattle();
    const names = calls.map(([name]) => name);
    expect(names.indexOf("stateOdds")).toBeGreaterThan(names.indexOf("battleTimeline"));
    expect(made("stateOdds")).toHaveLength(1);
    seek(100);
    act(() => emit({ name: "data-changed" }));
    await flush();
    expect(made("stateOdds")).toHaveLength(2);
    // The time stays where the player put it.
    expect(row()[0][0]).toBe("1:40");
  });

  it("stands at the end with reduced motion; the slider still works", async () => {
    reduceMotion();
    await openBattle();
    expect(row()[0][0]).toBe("7:10");
    expect(screen.queryByRole("button", { name: "Odtwórz" })).toBeNull();
    seek(100);
    expect(row()[0][0]).toBe("1:40");
    fireEvent.keyDown(document.body, { key: " " });
    expect(row()[0][0]).toBe("1:40");
  });
});

describe("a battle without a timeline", () => {
  beforeEach(() => answer("battleTimeline", null));

  it("has its numbers in the row, other facts under it, and no time", async () => {
    answer("vehicleHistoryOverview", averaging(2_800));
    await openBattle();
    expect(row()).toEqual([
      ["15 : 6", "wynik"],
      ["2", "zniszczenia"],
      ["244", "asysta"],
      ["2 223", "WN8"],
      ["+10%", "wobec średniej"],
    ]);
    expect(facts()).toEqual([
      ["83%", "celność"],
      ["13", "przebicia"],
      ["3", "wykryte"],
      ["1 870", "zablokowane"],
    ]);
    expect(document.querySelector(".timeline")).toBeNull();
    expect(screen.queryByRole("slider")).toBeNull();
    expect(screen.queryByRole("button", { name: /Odtwórz|Zatrzymaj|Dalej/ })).toBeNull();
    expect(made("stateOdds")).toHaveLength(0);
  });

  it("is the same when the timeline cannot be read or the teams are not stored", async () => {
    answer("battleTimeline", () => Promise.reject({ code: "database_error" }));
    answer("battleView", detail({}, { teams: null }));
    await openBattle();
    expect(row().map(([, label]) => label)).toEqual([
      "zniszczenia",
      "asysta",
      "WN8",
      "wobec średniej",
    ]);
    expect(screen.queryByRole("alert")).toBeNull();
    await press("Więcej liczb");
    expect(screen.getByText("Porównanie drużyn jest niedostępne dla tej bitwy.")).toBeVisible();
  });

  it("says that a battle does not count and compares it with nothing", async () => {
    answer("vehicleHistoryOverview", averaging(2_800));
    const view = detail();
    view.view.feedback = [{ code: "battle_not_counted" } as never];
    answer("battleView", view);
    await openBattle();
    expect(screen.getByRole("note")).toHaveTextContent("Ta bitwa nie liczy się do statystyk");
    expect(main().textContent).not.toMatch(/niż zwykle|\+10%/);
  });
});

describe("the states of Battle", () => {
  it("keeps the place of its head while it loads and can go back", async () => {
    answer("battleView", () => new Promise(() => {}));
    await openBattle();
    expect(document.querySelectorAll(".head .outline").length).toBeGreaterThan(2);
    expect(screen.queryByRole("heading", { level: 1, name: /na mapie/ })).toBeNull();
    await press("Wróć");
    expect(document.querySelector(".battles")).not.toBeNull();
  });

  it("explains an error and tries again", async () => {
    let failed = false;
    answer("battleView", () => {
      if (failed) return detail();
      failed = true;
      return Promise.reject({ code: "database_error" });
    });
    await openBattle();
    expect(screen.getByRole("alert")).toHaveTextContent("Zapis lub odczyt danych się nie powiódł");
    await press("Spróbuj ponownie");
    expect(screen.getByRole("heading", { level: 1, name: /na mapie/ })).toBeInTheDocument();
  });
});

describe("'Jak to działa' about the timeline", () => {
  it("says what the share counts and what it leaves out", async () => {
    render(
      <LanguageProvider initial="pl">
        <App />
      </LanguageProvider>,
    );
    await flush();
    await press("Ustawienia");
    fireEvent.click(screen.getByRole("tab", { name: "O aplikacji" }));
    await flush();
    const entry = screen.getByRole("button", { name: "Przebieg bitwy" });
    const body = document.getElementById(entry.getAttribute("aria-controls")!)!;
    expect(plain(body.textContent)).toMatch(/tylko z Twoich bitew.*wytrzymałości, mapy ani czasu/);
    expect(plain(body.textContent)).toMatch(/od 10/);
  });
});
