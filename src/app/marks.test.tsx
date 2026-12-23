/** Marks of Excellence (spec 38, stage 6): Tanks, the running and the ended Session, Battle. */
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "../i18n/language";
import { formatNumber } from "../lib/format";
import { answer, calls, emit, resetBackend } from "../test/backend";
import * as fx from "../test/fixtures";
import { plain } from "../test/text";
import type { Language, MoeOverview, MoeTank } from "../types";

vi.mock("../api", async (original) => {
  const { mockApi } = await import("../test/backend");
  return mockApi(await original<{ api: object }>());
});
const { App } = await import("./App");

const flush = async () => {
  for (let index = 0; index < 12; index++) await act(async () => Promise.resolve());
};
const start = async (language: Language = "pl") => {
  render(
    <LanguageProvider initial={language}>
      <App />
    </LanguageProvider>,
  );
  await flush();
};
const click = async (element: Element) => {
  fireEvent.click(element);
  await flush();
};
const button = (name: string | RegExp) => screen.getByRole("button", { name });
/** Tanks with the mark of the most played tank, Alpha. */
const openMark = async (language: Language = "pl") => {
  await start(language);
  await click(button(language === "pl" ? "Czołgi" : "Tanks"));
  await click(button(language === "pl" ? "Odznaka biegłości" : "Mark of Excellence"));
};
const words = (element: Element) =>
  [...element.children].map((part) => plain(part.textContent ?? ""));
const groups = (selector: string) => [...document.querySelectorAll(selector)].map(words);
const texts = (selector: string) =>
  [...document.querySelectorAll(selector)].map((item) => plain(item.textContent ?? ""));
const change = (name: string, values: Partial<MoeTank>): MoeOverview => {
  const list = fx.moe();
  return {
    ...list,
    tanks: list.tanks.map((tank) => (tank.tankName === name ? { ...tank, ...values } : tank)),
  };
};

beforeEach(() => {
  resetBackend();
  vi.useFakeTimers({ now: fx.NOW + 3_600_000, toFake: ["Date"] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("Tanks: the mark of one tank", () => {
  it("is the other view of the chart, asked for only then", async () => {
    await start();
    await click(button("Czołgi"));
    const views = screen.getByRole("group", { name: "Wykres" });
    expect(within(views).getByRole("button", { name: "Obrażenia" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(calls.map(([name]) => name)).not.toContain("moeVehicle");
    await click(button("Odznaka biegłości"));
    expect(button("Odznaka biegłości")).toHaveAttribute("aria-pressed", "true");
    expect(calls).toContainEqual(["moeVehicle", [101]]);
    expect(groups(".hero")).toEqual([["79%", "odznaka biegłości 1 z 3"]]);
    expect(document.querySelector(".tank-bars, .tank-columns")).toBeNull();
    await click(button("Obrażenia"));
    expect(document.querySelectorAll(".tank-bar")).toHaveLength(60);
  });

  it("has four numbers: what holds it, what the next needs, two changes", async () => {
    await openMark();
    expect(groups(".head-numbers > div")).toEqual([
      ["3 412", "utrzymuje procent"],
      ["3 720", "szacowana średnia do 85%"],
      ["+31", "średnia po ostatniej bitwie"],
      ["+2 pkt", "ostatnie 30 bitew"],
    ]);
  });

  it("has the full name in the tab and the heading, the short one only inside", async () => {
    await openMark();
    expect(document.querySelector(".mark-columns")!.textContent).toContain("odznaka");
    expect(texts(".chart-views button")).toEqual(["Obrażenia", "Odznaka biegłości"]);
  });

  it("speaks English", async () => {
    await openMark("en");
    expect(groups(".hero")).toEqual([["79%", "Mark of Excellence 1 of 3"]]);
    expect(groups(".head-numbers > div")).toEqual([
      ["3,412", "holds the percent"],
      ["3,720", "estimated average for 85%"],
      ["+31", "average after the last battle"],
      ["+2 pts", "last 30 battles"],
    ]);
  });

  it("has a surplus over 95% with three marks, and no way further", async () => {
    answer("moe", change("Alpha", { percent: 96, marks: 3, next: null, neededAverage: null }));
    answer("moeVehicle", fx.moeBattles(60, 96));
    await openMark();
    expect(groups(".hero")).toEqual([["96%", "odznaka biegłości 3 z 3"]]);
    expect(groups(".head-numbers > div")[1]).toEqual(["+1 pkt", "zapas nad 95%"]);
    expect(document.querySelector(".mark-target")).toBeNull();
  });

  it("has no surplus with three marks under 95%, and no estimate over a mark not given", async () => {
    answer("moe", change("Alpha", { percent: 91, marks: 3, next: null, neededAverage: null }));
    await openMark();
    expect(groups(".hero")).toEqual([["91%", "odznaka biegłości 3 z 3"]]);
    expect(groups(".head-numbers > div").map((group) => group[1])).toEqual([
      "utrzymuje procent",
      "średnia po ostatniej bitwie",
      "ostatnie 30 bitew",
    ]);
    cleanup();
    answer("moe", change("Alpha", { percent: 86, marks: 1, next: null, neededAverage: null }));
    await openMark();
    expect(groups(".hero")).toEqual([["86%", "odznaka biegłości 1 z 3"]]);
    expect(groups(".head-numbers > div")).toHaveLength(3);
    expect(document.querySelector(".mark-target")).toBeNull();
  });

  it("leaves the estimate out when the next mark is far, and shows … for no change", async () => {
    answer(
      "moe",
      change("Alpha", {
        percent: 40,
        marks: 0,
        next: null,
        neededAverage: null,
        averageChange: null,
        changeThirty: null,
      }),
    );
    await openMark();
    expect(groups(".head-numbers > div")).toEqual([
      ["3 412", "utrzymuje procent"],
      ["…", "średnia po ostatniej bitwie"],
      ["…", "ostatnie 30 bitew"],
    ]);
  });

  it("draws the battles with one hot spot, now, and the way to the next mark", async () => {
    await openMark();
    expect(document.querySelectorAll(".mark-now")).toHaveLength(1);
    expect(texts(".mark-now")).toEqual(["teraz"]);
    expect(texts(".mark-target")).toEqual(["średnio 3 720"]);
    expect(texts(".mark-line")).toEqual(["65%1 odznaka", "85%2 odznaki", "95%3 odznaki"]);
    expect(document.querySelectorAll('.mark-line[data-next="true"]')).toHaveLength(1);
    cleanup();
    answer("moe", change("Alpha", { battlesToNext: 23 }));
    await openMark();
    expect(texts(".mark-target")).toEqual(["ok. 23 bitwy"]);
  });

  it("reads a battle by the pointer and the keyboard and opens it", async () => {
    await openMark();
    const bars = [...document.querySelectorAll<HTMLButtonElement>(".mark-bar")];
    expect(bars).toHaveLength(60);
    expect(bars.filter((bar) => bar.tabIndex === 0)).toEqual([bars[59]]);
    fireEvent.pointerEnter(bars[59]);
    const last = fx.moeBattles()[59];
    const result = plain(formatNumber(last.result, "pl"));
    expect(texts(".tank-reading")[0]).toContain(`${result} z asystą`);
    expect(texts(".tank-reading")[0]).toMatch(/, 79%, średnia [+−]\d+$/);
    expect(bars[59]).toHaveAccessibleName(/79%/);
    act(() => bars[59].focus());
    fireEvent.keyDown(bars[59], { key: "ArrowLeft" });
    expect(document.activeElement).toBe(bars[58]);
    await click(bars[58]);
    expect(calls).toContainEqual(["battleView", ["battle-59"]]);
    // Back on the same view.
    await click(button("Wróć"));
    expect(button("Odznaka biegłości")).toHaveAttribute("aria-pressed", "true");
  });

  it("lists every tank, from the closest to its next mark", async () => {
    await openMark();
    expect(texts(".mark-list h2 > *")).toEqual([
      "Charlie",
      "najbliżej kolejnej odznaki",
      "brakuje 1 pkt",
      "",
    ]);
    const rows = [...document.querySelectorAll<HTMLButtonElement>(".mark-row")];
    expect(rows.map((row) => words(row).filter(Boolean))).toEqual([
      ["Charlie", "84%", "+1 pkt", "2 629", "2 650"],
      ["Alpha", "79%", "+2 pkt", "3 412", "3 720"],
      ["Bravo", "58%", "−2 pkt", "3 214", "3 410"],
      ["Echo", "41%", "−1 pkt", "1 902", "—"],
      ["Delta", "96%", "…", "2 980", "—"],
    ]);
    expect(rows.map((row) => row.getAttribute("aria-current"))).toEqual([
      null,
      "true",
      null,
      null,
      null,
    ]);
    await click(rows[2]);
    expect(screen.getByRole("combobox", { name: "Czołg" })).toHaveValue("Bravo");
    expect(button("Odznaka biegłości")).toHaveAttribute("aria-pressed", "true");
    expect(groups(".hero")[0][0]).toBe("58%");
  });

  it("tells no points to go when the closest tank waits for a mark it has the percent for", async () => {
    answer("moe", change("Charlie", { percent: 86, next: null, neededAverage: null }));
    await openMark();
    expect(texts(".mark-list h2 > *")).toEqual(["Charlie", "najbliżej kolejnej odznaki", ""]);
    cleanup();
    const list = fx.moe();
    answer("moe", { ready: true, tanks: list.tanks.filter((tank) => tank.marks === 3) });
    await openMark();
    expect(texts(".mark-list h2 > *")).toEqual(["Delta", "wszystkie trzy odznaki", ""]);
  });

  it("shows twelve tanks and the rest on demand", async () => {
    const list = fx.moe();
    const [first] = list.tanks;
    answer("moe", {
      ready: true,
      tanks: [
        ...list.tanks,
        ...Array.from({ length: 15 }, (_, index) => ({
          ...first,
          vehicleId: 200 + index,
          tankName: `Extra ${index}`,
        })),
      ],
    });
    await openMark();
    expect(document.querySelectorAll(".mark-row")).toHaveLength(12);
    await click(button(/^Wszystkie\s20\sczołgów$/));
    expect(document.querySelectorAll(".mark-row")).toHaveLength(20);
    expect(screen.queryByRole("button", { name: /^Wszystkie/ })).toBeNull();
  });

  it("explains itself in How it works", async () => {
    await openMark();
    await click(button("Jak to działa: Odznaki biegłości"));
    expect(screen.getByText(/ok\. 100 ostatnich bitew/)).toBeVisible();
    expect(screen.getByText(/14 dniami/)).toBeVisible();
  });
});

describe("Tanks: no mark to show", () => {
  it("asks to read the replays again while the scale is not known", async () => {
    answer("moe", { ready: false, tanks: [] });
    answer("moeVehicle", []);
    await openMark();
    expect(document.querySelector(".hero, .mark-chart, .mark-list")).toBeNull();
    expect(
      screen.getByText("Odczytaj powtórki, a pojawią się tu odznaki biegłości."),
    ).toBeInTheDocument();
    await click(button("Odczytaj wszystkie powtórki"));
    expect(calls.map(([name]) => name)).toContain("startImport");
    act(() =>
      emit({
        name: "import-progress",
        payload: { done: 5, total: 20, finished: false, cancelled: false },
      }),
    );
    await flush();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "25");
    expect(screen.queryByRole("button", { name: "Odczytaj wszystkie powtórki" })).toBeNull();
    // The way back to the damage stays.
    await click(button("Obrażenia"));
    expect(document.querySelectorAll(".tank-bar")).toHaveLength(60);
  });

  it("says why a tank has none, with the others under it", async () => {
    const list = fx.moe();
    answer("moe", { ready: true, tanks: list.tanks.filter((tank) => tank.vehicleId !== 101) });
    answer("moeVehicle", []);
    await openMark();
    expect(screen.getByText(/^Procent pojawi się po bitwie losowej/)).toBeInTheDocument();
    expect(button("Odczytaj wszystkie powtórki")).toBeInTheDocument();
    expect(document.querySelectorAll(".mark-row")).toHaveLength(4);
    cleanup();
    answer("vehicleHistoryOverview", fx.overview(3, 4));
    await openMark();
    expect(screen.getByText("Odznaki biegłości mają czołgi od tieru V.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Odczytaj wszystkie powtórki" })).toBeNull();
  });

  it("tries again after an error", async () => {
    answer("moe", () => Promise.reject({ code: "database_error" }));
    await openMark();
    expect(screen.getByRole("alert")).toBeInTheDocument();
    answer("moe", fx.moe());
    await click(button("Spróbuj ponownie"));
    expect(groups(".hero")[0][0]).toBe("79%");
  });
});

describe("Session: the mark of the last played tank", () => {
  const strip = () => document.querySelector<HTMLButtonElement>(".mark-strip");

  it("stands under the battles of a running session and opens the mark", async () => {
    await start();
    const last = fx
      .summary()
      .battles.reduce((a, b) => (a.battle.battleTime > b.battle.battleTime ? a : b)).battle;
    const tank = fx.moe().tanks.find((item) => item.vehicleId === last.wgTankId)!;
    expect(["Alpha", "Bravo"]).toContain(tank.tankName);
    answer("moe", change(tank.tankName!, { percent: 79, marks: 1, averageChange: 31 }));
    act(() => emit({ name: "data-changed" }));
    await flush();
    expect(groups(".mark-strip .mark-numbers > span")[0]).toEqual([
      "79%",
      `odznaka biegłości ${tank.tankName} 1 z 3`,
    ]);
    expect(groups(".mark-strip .mark-numbers > span")[1]).toEqual([
      "+31",
      "średnia po ostatniej bitwie",
    ]);
    expect(groups(".mark-strip .mark-numbers > span")[2][1]).toBe("utrzymuje procent");
    expect(groups(".mark-strip .mark-numbers > span")[3][1]).toMatch(/^szacowana średnia do/);
    expect(strip()!.querySelectorAll(".mark-gauge > i")).toHaveLength(3);
    await click(strip()!);
    expect(screen.getByRole("combobox", { name: "Czołg" })).toHaveValue(tank.tankName!);
    expect(button("Odznaka biegłości")).toHaveAttribute("aria-pressed", "true");
  });

  it("is not there without a mark, before the scale is known, or on an error", async () => {
    for (const value of [
      { ready: true, tanks: [] },
      { ready: false, tanks: [] },
      () => Promise.reject({ code: "database_error" }),
    ]) {
      answer("moe", value);
      await start();
      expect(document.querySelectorAll(".battle").length).toBeGreaterThan(0);
      expect(strip()).toBeNull();
      cleanup();
    }
  });

  it("is a fact of an ended session: its largest change, else the damage as before", async () => {
    const session = fx.session({ status: "ended", endedAt: fx.NOW + 3_600_000 });
    answer("snapshot", () => fx.snapshot({ activeSession: null, recentSessions: [session] }));
    answer("sessionSummary", () => ({ ...fx.summary(), session }));
    const third = () => groups(".foot .fact")[2];
    await start();
    await click(button("Sesja"));
    expect(strip()).toBeNull();
    expect(third()[1]).not.toMatch(/odznaka/);
    expect(groups(".foot .fact")).toHaveLength(4);
    cleanup();
    answer("moeSession", { vehicleId: 102, vehicleKey: null, tankName: "Bravo", change: -1 });
    await start();
    await click(button("Sesja"));
    expect(third()).toEqual(["−1 pkt", "odznaka biegłości Bravo"]);
  });
});

describe("Battle: the mark after it", () => {
  const openBattle = async () => {
    await start();
    await click(document.querySelector(".battle")!);
  };
  const facts = () => groups('[data-screen="battle"] .foot .fact');
  const row = () => groups('[data-screen="battle"] .head-numbers > div');
  const mark = { battleId: "x", battleTime: 1, percent: 79, averageChange: 31, result: 3_000 };

  it("takes the place of the accuracy under the timeline", async () => {
    answer("moeBattle", mark);
    await openBattle();
    expect(facts().at(-1)).toEqual(["+31", "średnia do odznaki biegłości 79%"]);
    expect(facts().flat()).not.toContain("celność");
  });

  it("is the percent when a battle before it is missing, and the accuracy without a mark", async () => {
    answer("moeBattle", { ...mark, averageChange: null });
    await openBattle();
    expect(facts().at(-1)).toEqual(["79%", "odznaka biegłości Bravo"]);
    cleanup();
    answer("moeBattle", () => Promise.reject({ code: "database_error" }));
    await openBattle();
    expect(facts().at(-1)![1]).toBe("celność");
  });

  it("stands in the row of numbers without a timeline", async () => {
    answer("battleTimeline", null);
    answer("moeBattle", mark);
    await openBattle();
    expect(row().at(-1)).toEqual(["+31", "średnia do odznaki biegłości 79%"]);
    expect(facts()[0][1]).toBe("celność");
  });
});
