/** Overview in the layout of 1.1 (spec 38, stage 3): the last 100 battles and three columns. */
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LiveStore } from "../features/live/store";
import { LanguageProvider } from "../i18n/language";
import { answer, calls, resetBackend } from "../test/backend";
import * as fx from "../test/fixtures";
import { plain } from "../test/text";
import type { Language } from "../types";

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

const flush = async () => {
  for (let index = 0; index < 12; index++) await act(async () => Promise.resolve());
};
const ended = () =>
  fx.snapshot({
    activeSession: null,
    recentSessions: [fx.session({ id: "session-0", status: "ended", endedAt: fx.NOW })],
  });
const open = async (language: Language = "pl") => {
  const view = render(
    <LanguageProvider initial={language}>
      <App />
    </LanguageProvider>,
  );
  await flush();
  const button = screen.queryByRole("button", {
    name: language === "pl" ? "Przegląd" : "Overview",
  });
  if (button) fireEvent.click(button);
  await flush();
  return view;
};
const pairs = (container: Element, selector: string) =>
  [...container.querySelectorAll(selector)].map((item) =>
    [...item.children].map((part) => plain(part.textContent ?? "")),
  );
const columns = (container: Element) => [...container.querySelectorAll<HTMLElement>(".three > *")];
const rows = (column: Element) =>
  [...column.querySelectorAll(".row-link")].map((row) =>
    [...row.querySelectorAll("[data-part]")].map((part) => plain(part.textContent ?? "")),
  );
const title = () => plain(screen.getByRole("heading", { level: 1 }).textContent ?? "");

beforeEach(() => {
  resetBackend();
  answer("snapshot", ended);
});
afterEach(cleanup);

describe("Overview: the last 100 battles", () => {
  it("opens with the averages of the last 100 and their difference from the 100 before", async () => {
    const { container } = await open();
    expect(title()).toBe("Ostatnie 100 bitew");
    expect(
      [...container.querySelectorAll(".head-facts > *")].map((e) => plain(e.textContent ?? "")),
    ).toEqual(["od 1 listopada", "12 sesji"]);
    expect(pairs(container, ".hero")).toEqual([["2 702", "średnie obrażenia"]]);
    expect(pairs(container, ".head-numbers > div")).toEqual([
      ["54%", "wygranych"],
      ["659", "średnia asysta"],
      ["2 218", "WN8"],
      ["+10%", "wobec poprzednich 100"],
    ]);
  });

  it("counts fewer battles as they are and leaves out a comparison with none before", async () => {
    answer("recentTotals", () => fx.recentTotals(9));
    const { container } = await open();
    expect(title()).toBe("Ostatnie 9 bitew");
    expect(pairs(container, ".head-numbers > div").map(([, label]) => label)).toEqual([
      "wygranych",
      "średnia asysta",
      "WN8",
    ]);
    answer("recentTotals", () => fx.recentTotals(1));
    cleanup();
    await open();
    expect(title()).toBe("Ostatnia bitwa");
  });

  it("shows no WN8 without XVM data and says where to turn it on", async () => {
    answer("snapshot", () => ({
      ...ended(),
      advancedStatus: { xvmEnabled: false, xvmLastUpdatedAt: null },
    }));
    answer("recentTotals", () => fx.recentTotals(100, false));
    const { container } = await open();
    expect(pairs(container, ".head-numbers > div").map(([, label]) => label)).toEqual([
      "wygranych",
      "średnia asysta",
      "wobec poprzednich 100",
    ]);
    expect(container.querySelector(".head-note")).toHaveTextContent("WN8 wyłączone");
    fireEvent.click(screen.getByRole("button", { name: "Włącz w Ustawieniach" }));
    await flush();
    expect(screen.getByRole("button", { name: "Ustawienia" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("speaks English with English plurals", async () => {
    const { container } = await open("en");
    expect(title()).toBe("Last 100 battles");
    expect(container.querySelector(".head-facts")).toHaveTextContent(
      /since 1 November.*12 sessions/u,
    );
    const [goals, tanks, groups] = columns(container);
    expect(plain(goals.querySelector("h2")?.textContent ?? "")).toBe("1 of 3 goals of the week");
    expect(plain(tanks.querySelector("h2")?.textContent ?? "")).toBe("Alpha 38 battles of 100");
    expect(plain(groups.querySelector("h2")?.textContent ?? "")).toMatch(
      /^58th damage percentile/u,
    );
  });
});

describe("Overview: the last session", () => {
  it("shows an ended session as its plate, 150 px high, and opens it", async () => {
    const { container } = await open();
    const session = container.querySelector<HTMLElement>(".session-slab")!;
    expect(plain(session.textContent ?? "")).toContain("9 bitew");
    expect(plain(session.textContent ?? "")).toContain("3 184 średnie obrażenia");
    expect(session.textContent).toContain("cieplej niż zwykle");
    expect(session.textContent).not.toContain("trwa");
    expect(session.querySelector<HTMLElement>(".damast-plate")?.style.height).toBe("150px");
    expect(container.querySelector(".battles")).toBeNull();
    fireEvent.click(session);
    await flush();
    expect(screen.getByRole("list", { name: "Bitwy sesji" })).toBeInTheDocument();
  });

  it("shows a running session as its battles; the best one is the hot spot", async () => {
    answer("snapshot", () => fx.snapshot());
    const { container } = await open();
    expect(container.querySelector(".session-slab")).toHaveTextContent(/trwa/u);
    expect(container.querySelector(".damast-plate")).toBeNull();
    expect(container.querySelectorAll(".battle")).toHaveLength(9);
    expect(container.querySelectorAll(".glow")).toHaveLength(1);
    fireEvent.click(container.querySelectorAll(".battle")[2]);
    await flush();
    expect(calls).toContainEqual(["battleView", ["battle-2"]]);
  });

  it("tells the background the session's temperature with the share of a screen", async () => {
    const show = vi.spyOn(LiveStore.prototype, "show");
    await open();
    const last = show.mock.calls.at(-1)?.[0];
    expect(last?.share).toBe("screen");
    expect(last?.heat?.temperature).toBe("warmer");
  });
});

describe("Overview: three columns", () => {
  it("shows the week's goals with their bars and opens Goals", async () => {
    const { container } = await open();
    const [goals] = columns(container);
    expect(plain(goals.querySelector("h2")?.textContent ?? "")).toBe("1 z 3 celów tygodnia");
    expect(rows(goals)).toEqual([
      ["Przeżyj co najmniej 35% bitew", "31%"],
      ["Na Alpha średnio co najmniej 3 300 obrażeń z asystą", "3 460"],
      ["Średnio co najmniej 1 450 XP", "1 390"],
    ]);
    const bars = [...goals.querySelectorAll<HTMLElement>(".goal-line > *")];
    expect(bars.map((bar) => bar.style.width)).toEqual(["88%", "100%", "95.9%"]);
    fireEvent.click(goals.querySelector(".row-link")!);
    await flush();
    expect(screen.getByRole("button", { name: "Cele" })).toHaveAttribute("aria-current", "page");
  });

  it("names the three most played tanks of the 100 with their temperature and average", async () => {
    answer("vehicleTemperatures", () => [
      fx.vehicleTemperature(101, 3_400),
      fx.vehicleTemperature(102, 2_702),
    ]);
    const { container } = await open();
    const [, tanks] = columns(container);
    expect(plain(tanks.querySelector("h2")?.textContent ?? "")).toBe("Alpha 38 bitew ze 100");
    expect(rows(tanks)).toEqual([
      ["Alpha", "średni X", "3 114"],
      ["Bravo", "średni X", "2 714"],
      ["Charlie", "średni X", "2 314"],
    ]);
    const points = [...tanks.querySelectorAll<HTMLElement>(".temp-point")];
    expect(points.map((point) => point.dataset.temp)).toEqual(["warmer", "usual", undefined]);
    fireEvent.click(tanks.querySelectorAll(".row-link")[1]);
    await flush();
    expect(calls).toContainEqual(["vehicleHistoryReport", [102]]);
  });

  it("names the three highest percentiles of the groups with the tank played most in each", async () => {
    const tables = fx.referenceTables();
    const [cell] = tables.cells;
    const at = (tier: number, position: number) => ({
      ...cell,
      tier,
      metrics: [fx.referenceMetric("damage", { ownPosition: position })],
    });
    answer("referenceTables", () => ({
      ...tables,
      cells: [cell, at(8, 41.2), at(9, 84.2), at(7, 62)],
    }));
    const { container } = await open();
    const groups = columns(container)[2];
    expect(plain(groups.querySelector("h2")?.textContent ?? "")).toBe(
      "84. percentyl obrażeń w grupie",
    );
    expect(rows(groups)).toEqual([
      ["średnie IX", "", "84."],
      ["średnie VII", "", "62."],
      ["średnie X", "Alpha", "58."],
    ]);
    fireEvent.click(groups.querySelectorAll(".row-link")[2]);
    await flush();
    expect(calls).toContainEqual(["vehicleHistoryReport", [101]]);
  });

  it("says what is missing where there is nothing to show yet", async () => {
    answer("weeklyReport", () => fx.weeklyReport({ goals: [] }));
    answer("referenceTables", () => fx.referenceTables({ level: "count_only", population: 120 }));
    const { container } = await open();
    const [goals, , groups] = columns(container);
    expect(goals).toHaveTextContent("W tym tygodniu bez celów.");
    expect(groups).toHaveTextContent(/Porównanie pojawi się/u);
  });

  it("has no trend charts, percentile tiles or cards", async () => {
    const { container } = await open();
    expect(container.querySelector(".card, .overview-spark, .overview-cell")).toBeNull();
    expect(calls.map(([name]) => name)).not.toContain("performanceTrends");
  });
});

describe("Overview: states", () => {
  it("keeps the place of every part while it loads and claims nothing", async () => {
    for (const request of ["recentTotals", "weeklyReport", "referenceTables"])
      answer(request, () => new Promise(() => {}));
    const { container } = await open();
    expect(container.querySelector(".outline-hero")).not.toBeNull();
    expect(screen.getAllByRole("status").length).toBeGreaterThan(0);
    expect(container.querySelectorAll(".three .outline").length).toBeGreaterThan(0);
    expect(container.querySelector(".layout")?.textContent).not.toMatch(/\d z \d|bez celów|—/u);
  });

  it("says once that the screen failed and loads it again", async () => {
    let broken = true;
    answer("recentTotals", () =>
      broken ? Promise.reject({ code: "database_error" }) : fx.recentTotals(),
    );
    const { container } = await open();
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(container.querySelector(".three")).toBeNull();
    broken = false;
    fireEvent.click(screen.getByRole("button", { name: "Spróbuj ponownie" }));
    await flush();
    expect(title()).toBe("Ostatnie 100 bitew");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("keeps the numbers when one column fails, with a retry in that column", async () => {
    let broken = true;
    answer("weeklyReport", () =>
      broken ? Promise.reject({ code: "database_error" }) : fx.weeklyReport(),
    );
    const { container } = await open();
    expect(title()).toBe("Ostatnie 100 bitew");
    const [goals, tanks] = columns(container);
    expect(within(goals).getByRole("alert")).toBeInTheDocument();
    expect(rows(tanks)).toHaveLength(3);
    broken = false;
    fireEvent.click(within(goals).getByRole("button", { name: "Spróbuj ponownie" }));
    await flush();
    expect(rows(columns(container)[0])).toHaveLength(3);
  });

  it("says what to do without a battle: one sentence and one action", async () => {
    answer("snapshot", () => fx.snapshot({ activeSession: null, recentSessions: [] }));
    answer("recentTotals", () => fx.recentTotals(0));
    answer("vehicleHistoryOverview", () => fx.overview(0));
    const { container } = await open();
    expect(title()).toBe("Przegląd");
    expect(container.querySelector(".screen-state p")).toHaveTextContent(
      "Zagraj bitwę losową, a przegląd wypełni się sam.",
    );
    fireEvent.click(screen.getByRole("button", { name: "Odczytaj wszystkie powtórki" }));
    await flush();
    expect(calls).toContainEqual(["startImport", []]);
    expect(container.querySelector(".three")).toBeNull();
  });
});
