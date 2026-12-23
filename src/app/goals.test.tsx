/** Goals in the layout of 1.1 (spec 38, stage 3): three bars of steel and the 5-battle challenge. */
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LiveStore } from "../features/live/store";
import { LanguageProvider } from "../i18n/language";
import { answer, calls, emit, resetBackend } from "../test/backend";
import * as fx from "../test/fixtures";
import { plain } from "../test/text";
import type { ChallengePresentation, Language } from "../types";

vi.mock("../api", async (original) => {
  const { mockApi } = await import("../test/backend");
  return mockApi(await original<{ api: object }>());
});
vi.mock("../features/damast/engine", () => ({
  renderStill: async (_plate: unknown, width: number, height: number) => ({
    id: 1,
    pixels: new Uint8ClampedArray(width * height * 4),
  }),
}));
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
  fireEvent.click(screen.getByRole("button", { name: language === "pl" ? "Cele" : "Goals" }));
  await flush();
  return view;
};
const pairs = (container: Element, selector: string) =>
  [...container.querySelectorAll(selector)].map((item) =>
    [...item.children].map((part) => plain(part.textContent ?? "")),
  );
const texts = (container: Element, selector: string) =>
  [...container.querySelectorAll(selector)].map((item) => plain(item.textContent ?? ""));
const goal = (container: Element, kind: string) =>
  container.querySelector<HTMLElement>(`.goal[data-goal="${kind}"]`)!;
const withChallenge = (overrides: Partial<ChallengePresentation> = {}) =>
  fx.snapshot({ activeChallenge: { ...fx.activeChallenge(), ...overrides } });
const finished = (overrides: Partial<ChallengePresentation> = {}) =>
  fx.snapshot({
    latestFinishedChallenge: {
      ...fx.activeChallenge(),
      status: "completed",
      finishedAt: fx.NOW,
      successfulBattles: 3,
      ...overrides,
    },
  });
const suggestions = () => ({
  suggestions: [
    { ...fx.activeChallenge(), suggestionId: "suggestion-1" },
    {
      ...fx.activeChallenge(),
      suggestionId: "suggestion-2",
      vehicleName: "Bravo",
      challengeType: "effective_survival",
      contributionFloor: 1_200,
      thresholdValue: null,
      frozenBaselineValue: 41,
    },
  ],
  unavailableReason: null,
});

beforeEach(() => {
  resetBackend();
  answer("snapshot", () => fx.snapshot({ latestFinishedChallenge: null }));
});
afterEach(cleanup);

describe("Goals: the week", () => {
  it("says how many goals are met and the week against the four before", async () => {
    const { container } = await open();
    expect(plain(screen.getByRole("heading", { level: 1 }).textContent ?? "")).toBe(
      "Cele na ten tydzień",
    );
    expect(texts(container, ".head-facts > *")).toEqual([
      "9–15 listopada",
      "39 bitew",
      "jak zwykle",
    ]);
    expect(pairs(container, ".hero")).toEqual([["1 z 3", "celów spełnionych"]]);
    // 104% of the own average against 99.25% in the four weeks before, and so on.
    expect(pairs(container, ".head-numbers > div")).toEqual([
      ["+5%", "obrażenia z asystą"],
      ["−9%", "przetrwanie"],
      ["+2%", "XP"],
      ["55%", "wygranych"],
    ]);
    expect(container.querySelector(".head-note")).toHaveTextContent(
      "wobec czterech poprzednich tygodni",
    );
  });

  it("tells the background the week's temperature", async () => {
    const show = vi.spyOn(LiveStore.prototype, "show");
    answer("weeklyReport", () =>
      fx.weeklyReport({
        indicators: [{ metric: "damage_assist", current: 120, previous: [100, 100, null, null] }],
      }),
    );
    const { container } = await open();
    expect(container.querySelector(".head-facts")).toHaveTextContent("cieplej niż zwykle");
    const last = show.mock.calls.at(-1)?.[0];
    expect(last?.share).toBe("screen");
    expect(last?.heat?.temperature).toBe("warmer");
  });

  it("draws every goal as a bar of steel with the target at 100 of 112", async () => {
    const { container } = await open();
    const read = (kind: string) => {
      const row = goal(container, kind);
      return [
        plain(row.querySelector("h2")?.textContent ?? ""),
        plain(row.querySelector(".big-44")?.textContent ?? ""),
        plain(row.querySelector(".goal-of")?.textContent ?? ""),
        row.querySelector<HTMLElement>(".ingot-steel")?.style.width,
      ];
    };
    expect(read("survival")).toEqual(["Przeżyj co najmniej 35% bitew", "31%", "z 35%", "78.6%"]);
    expect(read("tank_damage_assist")).toEqual([
      "Na Alpha średnio co najmniej 3 300 obrażeń z asystą",
      "3 460",
      "osiągnięty",
      "93.6%",
    ]);
    expect(read("xp")).toEqual(["Średnio co najmniej 1 450 XP", "1 390", "z 1 450", "85.6%"]);
    for (const line of container.querySelectorAll<HTMLElement>(".ingot-target"))
      expect(line.style.left).toBe("89.3%");
    expect(container.querySelectorAll(".ingot-steel canvas")).toHaveLength(3);
    expect(goal(container, "xp").querySelector("[role=img]")).toHaveAccessibleName(
      "96 procent celu",
    );
  });

  it("heats only the closest goal that is not met yet", async () => {
    const { container } = await open();
    const hot = [...container.querySelectorAll("[data-hot]")];
    expect(hot).toEqual([goal(container, "xp")]);
    expect(container.querySelectorAll(".glow")).toHaveLength(1);
    cleanup();
    const report = fx.weeklyReport();
    for (const item of report.goals) item.state = "achieved";
    answer("weeklyReport", () => report);
    answer("snapshot", () => withChallenge());
    // The challenge never takes the hot spot (spec 38: the closest goal is the only one).
    const { container: all } = await open();
    expect(all.querySelector("[data-hot], .glow, .ember-hot")).toBeNull();
  });

  it("flashes a goal met while the screen is open, once", async () => {
    const { container } = await open();
    expect(container.querySelector(".ember-flash")).toBeNull();
    const report = fx.weeklyReport();
    report.goals[2] = { ...report.goals[2], current: 1_460, state: "achieved" };
    answer("weeklyReport", () => report);
    await act(async () => emit({ name: "data-changed" }));
    await act(async () => new Promise((resolve) => setTimeout(resolve, 400)));
    await flush();
    expect(container.querySelectorAll(".ember-flash")).toHaveLength(1);
    expect(goal(container, "xp").querySelector(".ember-flash")).not.toBeNull();
    // No band of light crosses the steel (rejected by the author).
    expect(container.querySelector(".ember-sweep")).toBeNull();
    expect(goal(container, "survival")).toHaveAttribute("data-hot");
  });

  it("says how many battles a goal and the comparison still need", async () => {
    const report = fx.weeklyReport({ battles: 6, confidence: "too_few" });
    report.goals = [
      { ...report.goals[0], current: null, battles: 6, state: "too_few" },
      { ...report.goals[1], current: null, battles: 2, state: "too_few" },
    ];
    report.indicators = [{ metric: "damage_assist", current: null, previous: [97, null, 99, 100] }];
    answer("weeklyReport", () => report);
    const { container } = await open();
    expect(pairs(container, ".hero")).toEqual([["0 z 2", "celów spełnionych"]]);
    expect(texts(container, ".goal-of")).toEqual(["6 z 10 bitew", "2 z 5 bitew"]);
    expect(pairs(container, ".head-numbers > div")).toEqual([["55%", "wygranych"]]);
    expect(plain(container.querySelector(".head-note")?.textContent ?? "")).toBe("6 z 15 bitew");
    expect(container.querySelector("[data-hot]")).toBeNull();
  });

  it("explains a week without goals in one sentence and keeps the challenge", async () => {
    answer("weeklyReport", () => fx.weeklyReport({ goals: [] }));
    answer("snapshot", () => withChallenge());
    const { container } = await open();
    expect(container.querySelector(".hero")).toBeNull();
    expect(container).toHaveTextContent(/Za mało bitew w czterech poprzednich tygodniach/u);
    expect(container.querySelectorAll(".slab")).toHaveLength(5);
  });

  it("speaks English with English plurals", async () => {
    const { container } = await open("en");
    expect(pairs(container, ".hero")).toEqual([["1 of 3", "goals met"]]);
    expect(texts(container, ".goal-of")).toEqual(["of 35%", "met", "of 1,450"]);
    expect(texts(container, ".head-facts > *")[1]).toBe("39 battles");
  });

  it("has no last week, no list of old goals and no cards", async () => {
    const { container } = await open();
    expect(container).not.toHaveTextContent(/Poprzedni tydzień|Poprzednie cele/u);
    expect(container.querySelector(".card")).toBeNull();
    expect(calls.map(([name]) => name)).not.toContain("challengeHistory");
  });
});

describe("Goals: the challenge on 5 battles", () => {
  it("shows five plates: passed in steel, failed dark, the next named", async () => {
    answer("snapshot", () => withChallenge());
    const { container } = await open();
    const section = container.querySelector<HTMLElement>(".challenge")!;
    expect(plain(section.querySelector(".big-44")?.textContent ?? "")).toBe("1 z 3");
    expect(plain(section.querySelector("h2")?.textContent ?? "")).toBe(
      "Na Alpha co najmniej 1 900 obrażeń w 3 z 5 bitew",
    );
    const slabs = [...section.querySelectorAll<HTMLElement>(".slab")];
    expect(slabs.map((slab) => slab.dataset.result)).toEqual([
      "failed",
      "passed",
      undefined,
      undefined,
      undefined,
    ]);
    expect(slabs.map((slab) => plain(slab.textContent ?? ""))).toEqual([
      "1 620 Test Valley, niezaliczona",
      "2 480 Synthetic Hills, zaliczona",
      "następna",
      "",
      "",
    ]);
    expect(slabs.map((slab) => slab.querySelectorAll("canvas").length)).toEqual([0, 1, 0, 0, 0]);
  });

  it("asks before it drops a challenge, then drops it", async () => {
    answer("snapshot", () => withChallenge());
    await open();
    fireEvent.click(screen.getByRole("button", { name: "Porzuć wyzwanie" }));
    const dialog = screen.getByRole("dialog");
    expect(calls.map(([name]) => name)).not.toContain("abandonActiveChallenge");
    fireEvent.click(within(dialog).getByRole("button", { name: "Porzuć wyzwanie" }));
    await flush();
    expect(calls).toContainEqual(["abandonActiveChallenge", []]);
  });

  it("keeps a finished challenge until a new one is asked for", async () => {
    answer("snapshot", () => finished());
    answer("challengeSuggestions", suggestions);
    const { container } = await open();
    expect(container.querySelector(".challenge .big-44")).toHaveTextContent(/3 z 3/u);
    expect(container.querySelector(".challenge")).toHaveTextContent("ukończone");
    expect(container).not.toHaveTextContent("następna");
    expect(container.querySelector(".challenge .row-link")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Nowe wyzwanie" }));
    await flush();
    expect(container.querySelectorAll(".challenge .row-link")).toHaveLength(2);
    cleanup();
    // One dropped, or finished before this week, leaves no trace.
    answer("snapshot", () => finished({ status: "abandoned" }));
    const { container: dropped } = await open();
    expect(dropped.querySelectorAll(".challenge .row-link")).toHaveLength(2);
    cleanup();
    answer("snapshot", () => finished({ finishedAt: fx.NOW - 30 * 24 * 3_600_000 }));
    const { container: old } = await open();
    expect(old.querySelectorAll(".challenge .row-link")).toHaveLength(2);
  });

  it("lists suggestions with the own average and starts one", async () => {
    answer("challengeSuggestions", suggestions);
    const { container } = await open();
    expect(screen.getByRole("heading", { name: /^Wybierz wyzwanie na 5\sbitew$/u })).toBeVisible();
    expect(texts(container, ".challenge .row-link")).toEqual([
      "Na Alpha co najmniej 1 900 obrażeń w 3 z 5 bitew średnio 2 702",
      "Na Bravo przeżyj 3 z 5 bitew z co najmniej 1 200 obrażeń średnio 41%",
    ]);
    fireEvent.click(container.querySelector(".challenge .row-link")!);
    await flush();
    expect(calls).toContainEqual(["startVehicleChallenge", ["session-0", "suggestion-1"]]);
  });

  it("says when suggestions appear if there are none", async () => {
    const { container } = await open();
    expect(container.querySelector(".challenge p")).toHaveTextContent(
      /pojawią się tu propozycje celów/u,
    );
  });

  it("explains a start that failed", async () => {
    answer("challengeSuggestions", suggestions);
    answer("startVehicleChallenge", () => Promise.reject({ code: "database_error" }));
    const { container } = await open();
    fireEvent.click(container.querySelector(".challenge .row-link")!);
    await flush();
    expect(screen.getAllByRole("alert")).toHaveLength(1);
  });
});

describe("Goals: states", () => {
  it("keeps its place while it loads", async () => {
    answer("weeklyReport", () => new Promise(() => {}));
    const { container } = await open();
    expect(container.querySelector(".outline-hero")).not.toBeNull();
    expect(container.querySelectorAll(".outline-goal")).toHaveLength(3);
    expect(container.querySelector(".challenge")).toBeNull();
  });

  it("shows one error, also when both requests fail, and loads again", async () => {
    let broken = true;
    const failing = (value: unknown) => () =>
      broken ? Promise.reject({ code: "database_error" }) : value;
    answer("weeklyReport", failing(fx.weeklyReport()));
    answer("challengeSuggestions", failing(suggestions()));
    const { container } = await open();
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    broken = false;
    fireEvent.click(screen.getByRole("button", { name: "Spróbuj ponownie" }));
    await flush();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(container.querySelectorAll(".goal")).toHaveLength(3);
    expect(container.querySelectorAll(".challenge .row-link")).toHaveLength(2);
  });

  it("keeps the goals when only the suggestions fail", async () => {
    answer("challengeSuggestions", () => Promise.reject({ code: "database_error" }));
    const { container } = await open();
    expect(container.querySelectorAll(".goal")).toHaveLength(3);
    expect(within(container.querySelector(".challenge")!).getByRole("alert")).toBeVisible();
    expect(screen.getAllByRole("alert")).toHaveLength(1);
  });
});
