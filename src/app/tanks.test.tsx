/** Tanks in the layout of 1.1 (spec 38, stage 5): the tank as the title, its last battles, the
    players of its tier and class, its best maps. */
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LiveStore } from "../features/live/store";
import { LanguageProvider } from "../i18n/language";
import { relativeDay } from "../lib/dates";
import { liveTemperature, heatAgainst } from "../lib/ember";
import { answer, calls, emit, resetBackend } from "../test/backend";
import * as fx from "../test/fixtures";
import { plain } from "../test/text";
import type { Language } from "../types";

vi.mock("../api", async (original) => {
  const { mockApi } = await import("../test/backend");
  return mockApi(await original<{ api: object }>());
});
const { App } = await import("./App");

const flush = async () => {
  for (let index = 0; index < 12; index++) await act(async () => Promise.resolve());
};
const open = async (language: Language = "pl") => {
  const view = render(
    <LanguageProvider initial={language}>
      <App />
    </LanguageProvider>,
  );
  await flush();
  fireEvent.click(screen.getByRole("button", { name: language === "pl" ? "Czołgi" : "Tanks" }));
  await flush();
  return view;
};
const texts = (selector: string, root: ParentNode = document) =>
  [...root.querySelectorAll(selector)].map((item) => plain(item.textContent ?? ""));
const title = () => screen.getByRole<HTMLInputElement>("combobox", { name: "Czołg" });
const bars = () => [...document.querySelectorAll<HTMLButtonElement>(".tank-bar")];
const choose = async (name: RegExp) => {
  fireEvent.click(title());
  fireEvent.click(screen.getByRole("option", { name }));
  await flush();
};
const asked = (name: string) => calls.filter(([method]) => method === name).map(([, args]) => args);
const numbers = () =>
  [...document.querySelectorAll(".head-numbers > div")].map((item) =>
    [...item.children].map((part) => plain(part.textContent ?? "")),
  );

beforeEach(resetBackend);
afterEach(cleanup);

describe("Tanks: the title is the tank", () => {
  it("chooses the tank in the title, from the most played one, with its class and tier", async () => {
    await open();
    expect(screen.getByRole("heading", { level: 1, name: "Czołgi" })).toBeInTheDocument();
    expect(title()).toHaveValue("Alpha");
    expect(screen.queryByRole("navigation", { name: "Czołgi" })).toBeNull();
    fireEvent.click(title());
    const options = screen.getAllByRole("option");
    expect(options.map((option) => plain(option.textContent ?? ""))).toEqual([
      "Alpha średni X",
      "Bravo średni X",
      "Charlie średni X",
    ]);
    expect(options[0].querySelector(".vehicle-image")).not.toBeNull();
    expect(texts(".head-facts > span").slice(0, 3)).toEqual([
      "średni X",
      "214 bitew",
      plain(`ostatnia ${relativeDay(fx.NOW, Date.now(), "pl")}`),
    ]);
  });

  it("sorts by battles, not by the last one", async () => {
    const list = fx.overview();
    list.vehicles[2].totalBattles = 900;
    list.vehicles[1].lastBattleAt += 1;
    answer("vehicleHistoryOverview", list);
    await open();
    expect(title()).toHaveValue("Charlie");
    fireEvent.click(title());
    expect(texts('[role="option"]').map((text) => text.split(" ")[0])).toEqual([
      "Charlie",
      "Alpha",
      "Bravo",
    ]);
  });

  it("finds a tank by typing and keeps the old numbers until the new ones come", async () => {
    await open();
    const hero = texts(".hero .big")[0];
    let release: (value: unknown) => void = () => undefined;
    answer("vehicleForm", () => new Promise((resolve) => (release = resolve)));
    fireEvent.change(title(), { target: { value: "char" } });
    fireEvent.keyDown(title(), { key: "ArrowDown" });
    fireEvent.keyDown(title(), { key: "Enter" });
    await flush();
    expect(title()).toHaveValue("Charlie");
    expect(asked("vehicleForm").at(-1)).toEqual([103]);
    expect(texts(".hero .big")[0]).toBe(hero);
    expect(document.querySelector(".head-outline")).toBeNull();
    release(fx.vehicleForm(5));
    await flush();
    expect(bars()).toHaveLength(5);
  });

  it("has a class without a tier when the tier is unknown or out of range", async () => {
    for (const tier of [null, 0, 12]) {
      answer("vehicleHistoryOverview", fx.overview(3, tier));
      await open();
      expect(texts(".head-facts > span").slice(0, 2)).toEqual(["średni", "214 bitew"]);
      cleanup();
    }
  });

  it("keeps the chosen tank after a new battle", async () => {
    await open();
    await choose(/Bravo/u);
    const before = asked("vehicleForm").length;
    act(() => emit({ name: "data-changed" }));
    await flush();
    expect(asked("vehicleForm").length).toBe(before + 1);
    expect(asked("vehicleForm").at(-1)).toEqual([102]);
    expect(title()).toHaveValue("Bravo");
  });

  it("says what to do without any battle", async () => {
    answer("vehicleHistoryOverview", fx.overview(0));
    await open();
    expect(screen.getByRole("heading", { level: 1, name: "Czołgi" })).toBeInTheDocument();
    expect(screen.getByText(/^Zagraj bitwę losową, a czołgi/)).toBeInTheDocument();
    expect(screen.queryByRole("combobox")).toBeNull();
  });

  it("keeps the places of the numbers and the chart while they load", async () => {
    answer("vehicleHistoryOverview", () => new Promise(() => undefined));
    await open();
    expect(screen.getAllByRole("status")).toHaveLength(1);
    expect(document.querySelector(".head-outline")).not.toBeNull();
    expect(screen.queryByRole("combobox")).toBeNull();
    cleanup();
    answer("vehicleHistoryOverview", fx.overview());
    answer("vehicleForm", () => new Promise(() => undefined));
    await open();
    expect(title()).toHaveValue("Alpha");
    expect(screen.getAllByRole("status")).toHaveLength(1);
    expect(document.querySelector(".outline-tank")).not.toBeNull();
    expect(document.querySelector(".hero .big")).toBeNull();
  });

  it("explains an error and tries again", async () => {
    answer("vehicleHistoryOverview", () => Promise.reject({ code: "DATABASE" }));
    await open();
    expect(screen.getByRole("alert")).toBeInTheDocument();
    answer("vehicleHistoryOverview", fx.overview());
    fireEvent.click(screen.getByRole("button", { name: "Spróbuj ponownie" }));
    await flush();
    expect(title()).toHaveValue("Alpha");
    cleanup();
    answer("vehicleForm", () => Promise.reject({ code: "DATABASE" }));
    await open();
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(title()).toHaveValue("Alpha");
    answer("vehicleForm", fx.vehicleForm());
    fireEvent.click(screen.getByRole("button", { name: "Spróbuj ponownie" }));
    await flush();
    expect(bars()).toHaveLength(60);
  });
});

describe("Tanks: the head", () => {
  it("shows the last twenty battles against the own average on this tank", async () => {
    const form = fx.vehicleForm();
    form.recent = {
      battles: 20,
      winRate: 55,
      averageDamage: 2_528,
      averageAssist: 579,
      survivalRate: 45,
    };
    form.averageDamage = 2_968;
    answer("vehicleForm", form);
    const show = vi.spyOn(LiveStore.prototype, "show");
    await open();
    expect(texts(".hero > span")).toEqual(["2 528", "średnie obrażenia z ostatnich 20"]);
    expect(numbers()).toEqual([
      ["55%", "wygranych"],
      ["579", "średnia asysta"],
      ["45%", "przetrwanie"],
      ["−15%", "wobec Twojej średniej"],
    ]);
    expect(texts(".head-facts > span")[3]).toBe("chłodniej niż zwykle");
    const state = show.mock.calls.at(-1)?.[0];
    expect(state?.share).toBe("screen");
    expect(liveTemperature(state?.heat ?? null, "screen")).toBe(
      liveTemperature(heatAgainst(2_528, 2_968), "screen"),
    );
  });

  it("compares from ten battles behind the average", async () => {
    answer("vehicleForm", { ...fx.vehicleForm(), averageBattles: 9 });
    await open();
    expect(numbers()).toHaveLength(3);
    expect(texts(".head-facts > span")).toHaveLength(3);
    expect(document.querySelector(".tank-average")).toBeNull();
    cleanup();
    answer("vehicleForm", { ...fx.vehicleForm(), averageBattles: 10 });
    await open();
    expect(numbers()).toHaveLength(4);
    expect(document.querySelector(".tank-average")).not.toBeNull();
  });

  it("names a smaller number of battles, and none without a counted one", async () => {
    answer("vehicleForm", fx.vehicleForm(5));
    await open();
    expect(texts(".hero > .label")).toEqual(["średnie obrażenia z 5 bitew"]);
    cleanup();
    answer("vehicleForm", fx.vehicleForm(1));
    await open();
    expect(texts(".hero > .label")).toEqual(["średnie obrażenia z 1 bitwy"]);
    cleanup();
    answer("vehicleForm", fx.vehicleForm(0));
    await open();
    expect(document.querySelector(".hero")).toBeNull();
    expect(numbers()).toEqual([]);
    expect(bars()).toHaveLength(0);
    expect(screen.getByText(/^Zagraj tym czołgiem bitwę losową/u)).toBeInTheDocument();
  });

  it("speaks English", async () => {
    answer("vehicleForm", fx.vehicleForm(5));
    await open("en");
    expect(texts(".hero > .label")).toEqual(["average damage of 5 battles"]);
    expect(texts(".head-facts > span").slice(0, 2)).toEqual(["medium X", "214 battles"]);
    cleanup();
    answer("vehicleForm", fx.vehicleForm());
    await open("en");
    expect(texts(".hero > .label")).toEqual(["average damage of the last 20"]);
    expect(numbers().map(([, label]) => label)).toEqual([
      "wins",
      "average assist",
      "survival",
      "against your average",
    ]);
  });
});

describe("Tanks: the chart", () => {
  it("draws the last sixty battles as bars with the average above them", async () => {
    await open();
    expect(screen.getByRole("region", { name: "Obrażenia" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: /^Obrażenia, 60\sbitew$/u })).toBeInTheDocument();
    expect(bars()).toHaveLength(60);
    expect(plain(document.querySelector(".tank-average")?.textContent ?? "")).toBe(
      "Twoja średnia 2 702",
    );
    expect(texts(".tank-ends > span")).toEqual(["60 bitew temu", "ostatnia"]);
  });

  it("measures every bar from zero to the most damage, the average on the same scale", async () => {
    const form = fx.vehicleForm(4);
    [1_000, 4_000, 0, 2_000].forEach((damage, index) => (form.battles[index].damage = damage));
    answer("vehicleForm", { ...form, averageDamage: 2_000, averageBattles: 10 });
    await open();
    const height = (bar: Element) => (bar.firstElementChild as HTMLElement).style.height;
    expect(bars().map(height)).toEqual(["25%", "100%", "0%", "50%"]);
    expect(document.querySelector<HTMLElement>(".tank-average-line")!.style.bottom).toBe("50%");
  });

  it("keeps the average inside the chart when every battle is below it", async () => {
    const form = fx.vehicleForm(2);
    form.battles.forEach((battle) => (battle.damage = 1_000));
    answer("vehicleForm", { ...form, averageDamage: 2_000, averageBattles: 10 });
    await open();
    expect(document.querySelector<HTMLElement>(".tank-average-line")!.style.bottom).toBe("100%");
    expect((bars()[0].firstElementChild as HTMLElement).style.height).toBe("50%");
  });

  it("makes the best battle the one hot spot, the newest of equal ones", async () => {
    const form = fx.vehicleForm(5);
    [3_000, 1_000, 3_000, 2_000, 500].forEach(
      (damage, index) => (form.battles[index].damage = damage),
    );
    answer("vehicleForm", { ...form, averageDamage: 2_000, averageBattles: 10 });
    await open();
    expect(bars().map((bar) => bar.dataset.hot)).toEqual([
      undefined,
      undefined,
      "true",
      undefined,
      undefined,
    ]);
  });

  it.each([
    ["without an average to compare with", null],
    ["when even the best is no warmer than usual", 3_000],
  ])("lights no battle %s", async (_, averageDamage) => {
    const form = fx.vehicleForm(2);
    form.battles.forEach((battle) => (battle.damage = 3_100));
    answer("vehicleForm", { ...form, averageDamage, averageBattles: 10 });
    await open();
    expect(document.querySelector(".tank-bar[data-hot]")).toBeNull();
  });

  it("has no hot spot when no battle did damage", async () => {
    const form = fx.vehicleForm(2);
    form.battles.forEach((battle) => (battle.damage = 0));
    answer("vehicleForm", form);
    await open();
    expect(document.querySelector(".tank-bar[data-hot]")).toBeNull();
    expect((bars()[0].firstElementChild as HTMLElement).style.height).toBe("0%");
  });

  it("is one stop of the Tab key, read with the arrows", async () => {
    await open();
    const list = bars();
    expect(list.filter((bar) => bar.tabIndex === 0)).toEqual([list[59]]);
    act(() => list[59].focus());
    const reading = () => plain(document.querySelector(".tank-reading")?.textContent ?? "");
    expect(reading()).toMatch(/, Synthetic Hills, 2 183, wygrana$/u);
    expect(list[59]).toHaveAccessibleName(/Synthetic Hills/u);
    fireEvent.keyDown(list[59], { key: "ArrowRight" });
    expect(list[59]).toHaveFocus();
    fireEvent.keyDown(list[59], { key: "ArrowLeft" });
    expect(list[58]).toHaveFocus();
    expect(list.filter((bar) => bar.tabIndex === 0)).toEqual([list[58]]);
    fireEvent.keyDown(list[58], { key: "Home" });
    expect(list[0]).toHaveFocus();
    expect(reading()).toMatch(/Test Valley, 1 500, porażka$/u);
    fireEvent.keyDown(list[0], { key: "End" });
    expect(list[59]).toHaveFocus();
    act(() => list[59].blur());
    expect(reading()).toBe("");
    fireEvent.pointerEnter(list[0]);
    expect(reading()).toMatch(/Test Valley/u);
    fireEvent.pointerLeave(document.querySelector(".tank-chart")!);
    expect(reading()).toBe("");
  });

  it("opens a battle with a click", async () => {
    await open();
    fireEvent.click(bars()[2]);
    await flush();
    expect(asked("battleView").at(-1)).toEqual(["battle-3"]);
    expect(document.querySelector('[data-screen="battle"]')).not.toBeNull();
  });

  it("draws one battle and five battles in the width of thirty", async () => {
    for (const [count, width] of [
      [1, "3.3%"],
      [5, "16.7%"],
      [60, "100%"],
    ] as const) {
      answer("vehicleForm", fx.vehicleForm(count));
      await open();
      expect(bars()).toHaveLength(count);
      expect(document.querySelector<HTMLElement>(".tank-bars")!.style.width).toBe(width);
      cleanup();
    }
    answer("vehicleForm", fx.vehicleForm(1));
    await open();
    expect(texts(".tank-ends > span")).toEqual(["ostatnia"]);
  });
});

describe("Tanks: against the players", () => {
  const section = () => screen.getByRole("region", { name: "Na tle graczy z Twoich bitew" });

  it("shows the percentile of damage, then every metric with its own", async () => {
    await open();
    expect(plain(section().querySelector("h2")!.textContent ?? "")).toBe(
      "58. percentyl obrażeń średnie X",
    );
    expect(
      [...section().querySelectorAll(".players-row")].map((row) => [
        plain(row.querySelector(".players-name")!.textContent ?? ""),
        plain(row.lastElementChild!.textContent ?? ""),
      ]),
    ).toEqual([
      ["Obrażenia", "58."],
      ["Asysta", "63."],
      ["Wykrycia", "61."],
      ["Zniszczenia", "53."],
      ["Zablokowane", "66."],
      ["Czas w bitwie", "47."],
      ["Celność", "tylko tło"],
    ]);
    expect(section().textContent).not.toMatch(/lepsz|gorsz|słab|dobr|świetn|ocen/iu);
  });

  it("reads the numbers of a row under the pointer and with the keyboard", async () => {
    await open();
    const damage = screen.getByRole("img", { name: /^Obrażenia:/u });
    expect(damage).toHaveAccessibleName(
      /Obrażenia: środkowa połowa graczy 1\s100–2\s300, mediana graczy 1\s650, 90% graczy do 3\s050, Ty 1\s870/u,
    );
    const reading = () => plain(section().querySelector(".players-reading")?.textContent ?? "");
    expect(reading()).toBe("");
    act(() => damage.focus());
    expect(reading()).toBe("Obrażenia, Ty 1 870, gracze 1 650");
    act(() => damage.blur());
    expect(reading()).toBe("");
    const accuracy = screen.getByRole("img", { name: /^Celność/u });
    fireEvent.pointerEnter(accuracy);
    expect(reading()).toBe("Celność w %, gracze 71");
    expect(accuracy.querySelector(".players-own")).toBeNull();
    fireEvent.pointerLeave(accuracy);
    expect(reading()).toBe("");
  });

  it("explains its signs in a legend, without the dot when there is none", async () => {
    await open();
    const legend = () => texts('[aria-label="Legenda"] > li', section());
    expect(legend()).toEqual(["Ty", "mediana graczy", "środkowa połowa graczy"]);
    cleanup();
    answer(
      "referenceTables",
      fx.referenceTables({
        ownBattles: 4,
        metrics: [
          fx.referenceMetric("damage", { ownCount: 4, ownMedian: null, ownPosition: null }),
        ],
      }),
    );
    await open();
    expect(legend()).toEqual(["mediana graczy", "środkowa połowa graczy"]);
    expect(section().querySelector(".players-own")).toBeNull();
    expect(plain(section().querySelector("h2")!.textContent ?? "")).toBe("Na tle graczy średnie X");
    expect(plain(section().textContent ?? "")).toContain("Twoja mediana · 4 z 10 bitew");
  });

  it("says how far the background is, or why there is none", async () => {
    const said = async (tier: number | null, cell: Parameters<typeof fx.referenceTables>[0]) => {
      cleanup();
      answer("vehicleHistoryOverview", fx.overview(3, tier));
      answer("referenceTables", fx.referenceTables(cell));
      await open();
      return plain(section().textContent ?? "");
    };
    expect(await said(10, { level: "count_only", population: 120 })).toContain(
      "tło · 120 z 200 wyników",
    );
    expect(document.querySelectorAll(".players-row")).toHaveLength(0);
    expect(await said(10, { level: "approximate", population: 140 })).toContain(
      "orientacyjnie · 140 z 200 wyników",
    );
    expect(document.querySelectorAll(".players-row")).toHaveLength(7);
    expect(await said(9, {})).toContain("tło · 0 z 200 wyników");
    expect(await said(null, {})).toContain("Porównanie wymaga tieru i klasy czołgu.");
    expect(await said(5, { tier: 5 })).toContain("Porównanie od VI poziomu.");
  });
});

describe("Tanks: the maps", () => {
  const section = () => screen.getByRole("region", { name: "Mapy" });
  const filters = () =>
    ["Czołg", "Mapa"].map((name) => screen.getByRole<HTMLInputElement>("combobox", { name }).value);

  it("names the five maps with the highest average, best first", async () => {
    await open();
    expect(plain(section().querySelector("h2")!.textContent ?? "")).toBe(
      "Synthetic Hills najwięcej obrażeń",
    );
    const rows = within(section()).getAllByRole("button");
    expect(rows.map((row) => plain(row.textContent ?? ""))).toEqual([
      "Synthetic Hills 31 bitew 3 480",
      "Example Port 19 bitew 2 729",
      "Sample Dunes 22 bitwy 2 607",
      "Mock River 16 bitew 2 346",
      "Test Valley 24 bitwy 2 150",
      "Wszystkie bitwy na Alpha",
    ]);
    const widths = [...section().querySelectorAll<HTMLElement>(".map-line > span")].map(
      (bar) => bar.style.width,
    );
    expect(widths[0]).toBe("100%");
    expect(widths[1]).toBe("78.4%");
  });

  it("opens History with the tank and the map", async () => {
    await open();
    await choose(/Bravo/u);
    fireEvent.click(within(section()).getByRole("button", { name: /^Mock River/u }));
    await flush();
    expect(screen.getByRole("tab", { name: "Bitwy" })).toHaveAttribute("aria-selected", "true");
    expect(asked("battleHistory").at(-1)?.[0]).toMatchObject({
      vehicleId: 102,
      mapKey: "94_mock_river",
    });
    expect(asked("historyTotals").at(-1)).toEqual([102, "94_mock_river", null]);
    expect(filters()).toEqual(["Bravo", "Mock River"]);
  });

  it("opens History with every battle on the tank, and History by itself has no filter", async () => {
    await open();
    fireEvent.click(within(section()).getByRole("button", { name: "Wszystkie bitwy na Alpha" }));
    await flush();
    expect(asked("battleHistory").at(-1)?.[0]).toMatchObject({ vehicleId: 101, mapKey: null });
    expect(filters()).toEqual(["Alpha", "wszystkie"]);
    fireEvent.click(screen.getByRole("button", { name: "Historia" }));
    await flush();
    fireEvent.click(screen.getByRole("tab", { name: "Bitwy" }));
    await flush();
    expect(asked("battleHistory").at(-1)?.[0]).toMatchObject({ vehicleId: null, mapKey: null });
  });

  it("says when maps appear", async () => {
    answer("vehicleHistoryReport", fx.vehicleReport(0));
    await open();
    expect(plain(section().textContent ?? "")).toContain(
      "Mapy pojawią się po co najmniej 4 bitwach na jednej mapie.",
    );
    expect(within(section()).getAllByRole("button")).toHaveLength(1);
  });
});
