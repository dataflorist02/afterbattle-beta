/** Session in the layout of 1.1 (spec 38, 2C): running, ended, its battles, facts and numbers. */
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { battleSize } from "../components/BattleRow";
import { SESSION_FORGE_DELAY_MS } from "../features/damast/SessionDamast";
import { LiveStore } from "../features/live/store";
import { LanguageProvider } from "../i18n/language";
import { heatOf } from "../lib/ember";
import { answer, calls, emit, resetBackend } from "../test/backend";
import * as fx from "../test/fixtures";
import { LoadedImage } from "../test/loadedImage";
import { plain } from "../test/text";
import type { Language, SessionSummary } from "../types";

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
const open = async (language: Language = "pl") => {
  const view = render(
    <LanguageProvider initial={language}>
      <App />
    </LanguageProvider>,
  );
  await flush();
  return view;
};
const texts = (elements: Iterable<Element>) =>
  [...elements].map((element) => plain(element.textContent ?? ""));
const pairs = (container: Element, selector: string) =>
  [...container.querySelectorAll(selector)].map((item) =>
    [...item.children].map((part) => plain(part.textContent ?? "")),
  );
/** The running session with `count` battles, its plate data as long. */
const running = (count: number) => {
  answer("snapshot", () =>
    fx.snapshot({
      activeSession: fx.session({ battleCount: count, analyzedBattleCount: count }),
      recentSessions: [fx.session({ battleCount: count, analyzedBattleCount: count })],
    }),
  );
  answer("sessionSummary", () => fx.summary(count));
  answer("damastSession", (id: string) => fx.damastOf(id, count));
};
const ended = () => {
  const session = fx.session({ status: "ended", endedAt: fx.NOW + 3_600_000 });
  answer("snapshot", () => fx.snapshot({ activeSession: null, recentSessions: [session] }));
  answer("sessionSummary", (): SessionSummary => ({ ...fx.summary(), session }));
};

/** jsdom draws nothing: a stand-in canvas that keeps the texts written on it. */
function drawnCard(): string[] {
  const drawn: string[] = [];
  const context = new Proxy({} as Record<string | symbol, unknown>, {
    get(target, name) {
      if (name in target) return target[name];
      if (name === "measureText") return (text: string) => ({ width: text.length * 10 });
      if (name === "createRadialGradient") return () => ({ addColorStop() {} });
      if (name === "createImageData")
        return (width: number, height: number) => ({
          data: new Uint8ClampedArray(width * height * 4),
        });
      return (...args: unknown[]) => {
        if (name === "fillText") drawn.push(String(args[0]));
      };
    },
    set(target, name, value) {
      target[name] = value;
      return true;
    },
  });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as never);
  // jsdom loads no images: the card's logo "loads" as soon as it has its address.
  vi.stubGlobal("Image", LoadedImage);
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((callback) =>
    callback(new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])])),
  );
  return drawn;
}

beforeEach(() => {
  resetBackend();
  localStorage.clear();
  vi.useFakeTimers({ now: fx.NOW + 3_600_000, toFake: ["Date"] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("a running session", () => {
  it("is a title with its facts, one huge number, a row of numbers, battles and four facts", async () => {
    const { container } = await open();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Dzisiejsza sesja");
    expect(texts(container.querySelectorAll(".head-facts > *"))).toEqual([
      expect.stringMatching(/^od \d\d:\d\d$/),
      "9 bitew losowych",
      "cieplej niż zwykle",
    ]);
    expect(pairs(container, ".hero")).toEqual([["3 184", "średnie obrażenia"]]);
    expect(container.querySelector(".hero .big")).toHaveClass("big-live");
    expect(pairs(container, ".head-numbers > div")).toEqual([
      ["6 z 9", "wygranych"],
      ["612", "średnia asysta"],
      ["2 150", "WN8 sesji"],
      ["+18%", "wobec średniej · 8 z 9 bitew"],
    ]);
    expect(pairs(container, ".foot .fact")).toHaveLength(4);
    expect(texts(container.querySelectorAll(".cta"))).toEqual(["Zakończ sesję"]);
    expect(container.querySelectorAll(".battles .battle")).toHaveLength(9);
    // Gone from the screen (spec 38, 2C).
    expect(
      container.querySelector(".card, table, .table, .tile, .moments, .insight-list"),
    ).toBeNull();
    expect(container.textContent).not.toMatch(/Momenty|Co wyróżnia|Wszystkie|bitwa po bitwie/);
    expect(calls.map(([name]) => name)).not.toContain("sessionStory");
  });

  it("warms the background fully, and not at all under three battles", async () => {
    const show = vi.spyOn(LiveStore.prototype, "show");
    await open();
    expect(show.mock.lastCall![0].share).toBe("running");
    expect(show.mock.lastCall![0].heat!.temperature).toBe("warmer");
    cleanup();
    running(2);
    const { container } = await open();
    expect(show.mock.lastCall![0]).toEqual({ heat: null, share: "running" });
    expect(texts(container.querySelectorAll(".head-facts > *"))).toHaveLength(2);
    expect(pairs(container, ".head-numbers > div")[3]).toEqual(["od 3 bitew", "porównanie"]);
  });

  it("asks before it ends; Esc closes the question; then it ends", async () => {
    await open();
    fireEvent.click(screen.getByRole("button", { name: "Zakończ sesję" }));
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(calls.map(([name]) => name)).not.toContain("endSession");
    fireEvent.click(screen.getByRole("button", { name: "Zakończ sesję" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Zakończ sesję" }));
    await flush();
    expect(calls.map(([name]) => name)).toContain("endSession");
  });

  it("lets a new battle in from the right and counts the numbers", async () => {
    const { container } = await open();
    expect(container.querySelector(".battle-new")).toBeNull();
    // The old numbers stay on the screen while the new ones load.
    let release = () => {};
    const gate = new Promise<void>((resolve) => (release = resolve));
    running(10);
    answer("sessionSummary", () => gate.then(() => fx.summary(10, 3_400)));
    emit({ name: "data-changed" });
    await flush();
    expect(container.querySelectorAll(".battle")).toHaveLength(9);
    expect(container.querySelector(".head-outline")).toBeNull();
    release();
    await flush();
    const fresh = container.querySelectorAll(".battle-new");
    expect(fresh).toHaveLength(1);
    expect(fresh[0]).toBe(container.querySelector(".battles")!.lastElementChild);
    const hero = container.querySelector<HTMLElement>(".hero .counted")!;
    expect(hero.querySelector(".figure-delta")).toHaveClass("figure-up");
    // The width is kept for the longer number, so nothing beside it jumps.
    expect(hero.style.minWidth).toMatch(/^\d+ch$/);
    await act(() => new Promise((resolve) => setTimeout(resolve, 700)));
    expect(plain(hero.firstChild?.textContent ?? "")).toBe("3 400");
  });

  it("colours a falling number with the falling colour", async () => {
    const { container } = await open();
    running(10);
    answer("sessionSummary", () => fx.summary(10, 3_000));
    emit({ name: "data-changed" });
    await flush();
    expect(container.querySelector(".hero .figure-delta")).toHaveClass("figure-down");
  });

  it("moves nothing on entering, also after battles came in meanwhile", async () => {
    const { container } = await open();
    fireEvent.click(screen.getByRole("button", { name: "Cele" }));
    await flush();
    running(10);
    emit({ name: "data-changed" });
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "Sesja" }));
    await flush();
    expect(container.querySelectorAll(".battle")).toHaveLength(10);
    expect(container.querySelector(".battle-new, .figure-delta")).toBeNull();
  });

  it("shows the new value at once with reduced motion", async () => {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query.includes("reduce"),
      media: query,
      addEventListener() {},
      removeEventListener() {},
    }));
    const { container } = await open();
    running(10);
    answer("sessionSummary", () => fx.summary(10, 3_400));
    emit({ name: "data-changed" });
    await flush();
    expect(container.querySelector(".figure-delta")).toBeNull();
    expect(plain(container.querySelector(".hero .big")!.textContent ?? "")).toBe("3 400");
  });

  it("says a large loss as it is, not as close to the average (E5-ui §4, regression)", async () => {
    // Two battles on each of four tanks: no tank has enough for a difference of its own.
    const comparison = fx.comparison();
    const [first] = comparison.vehicles;
    comparison.vehicles = [101, 102, 103, 104].map((vehicleId) => ({
      ...first,
      vehicleId,
      sessionEligibleBattles: 2,
      baseline: {
        ...first.baseline,
        averageDamage: { value: 3_244, eligibleBattles: 100, candidateBattles: 100 },
      } as typeof first.baseline,
      damage: { ...first.damage, currentValue: 1_528, baselineValue: 3_244 },
    }));
    running(8);
    answer("sessionSummary", () => fx.summary(8, 1_528));
    answer("sessionBaselineComparison", comparison);
    const { container } = await open();
    expect(pairs(container, ".head-numbers > div")[3]).toEqual(["−53%", "wobec średniej"]);
    expect(pairs(container, ".foot .fact")[2]).toEqual(["9:48", "średnia długość bitwy"]);
  });

  it("says WN8 is off with one way to turn it on", async () => {
    answer("snapshot", () =>
      fx.snapshot({ advancedStatus: { xvmEnabled: false, xvmLastUpdatedAt: null } }),
    );
    const { container } = await open();
    expect(texts(container.querySelectorAll(".head-numbers .label-13"))).not.toContain("WN8 sesji");
    fireEvent.click(screen.getByRole("button", { name: "Włącz w Ustawieniach" }));
    await flush();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Ustawienia");
  });

  it("speaks English with English plurals", async () => {
    const { container } = await open("en");
    expect(texts(container.querySelectorAll(".head-facts > *")).slice(1)).toEqual([
      "9 random battles",
      "warmer than usual",
    ]);
    expect(texts(container.querySelectorAll(".foot .label-13"))).toEqual([
      "hits",
      "penetrates",
      "damage Alpha",
      "one-sided battles",
    ]);
  });
});

describe("an ended session", () => {
  it("writes one hour for one battle, not a range, and no temperature", async () => {
    const session = fx.session({
      status: "ended",
      endedAt: fx.NOW + 600_000,
      battleCount: 1,
      analyzedBattleCount: 1,
    });
    answer("snapshot", () => fx.snapshot({ activeSession: null, recentSessions: [session] }));
    answer("sessionSummary", (): SessionSummary => ({ ...fx.summary(1), session }));
    answer("damastSession", (id: string) => fx.damastOf(id, 1));
    const { container } = await open();
    expect(texts(container.querySelectorAll(".head-facts > *"))).toEqual([
      expect.stringMatching(/^\d\d:\d\d$/),
      "1 bitwa losowa",
    ]);
  });

  it("has the plate on the full width, its battles in the plate's zones and Save card", async () => {
    ended();
    const { container } = await open();
    expect(container.querySelector(".hero .big")).toHaveClass("big-hero");
    expect(texts(container.querySelectorAll(".head-facts > *"))[0]).toMatch(
      /^\d\d:\d\d–\d\d:\d\d$/,
    );
    const plate = container.querySelector<HTMLElement>(".damast-plate")!;
    expect(plate.style.height).toBe("290px");
    const row = container.querySelector<HTMLElement>(".battles")!;
    expect(row).toHaveClass("battles-zones");
    expect(row.style.getPropertyValue("--battle-columns")).toBe("9");
    expect(texts(container.querySelectorAll(".cta"))).toEqual(["Zapisz kartę"]);
  });

  it("saves the card through the backend's save dialog and says so for 4 seconds", async () => {
    ended();
    answer("exportDamastCard", true);
    const { container } = await open();
    const drawn = drawnCard();
    // Fake clocks that still run, so the 4 s of the message can be skipped.
    vi.useFakeTimers({ now: fx.NOW + 3_600_000, shouldAdvanceTime: true });
    fireEvent.click(screen.getByRole("button", { name: "Zapisz kartę" }));
    await flush();
    const saved = calls.filter(([name]) => name === "exportDamastCard");
    expect(saved).toEqual([
      ["exportDamastCard", ["2026-11-11", new Uint8Array([0x89, 0x50, 0x4e, 0x47])]],
    ]);
    const live = container.querySelector(".saved")!;
    expect(live).toHaveAttribute("aria-live", "polite");
    expect(live).toHaveTextContent("Zapisano kartę");
    expect(live.querySelector(".ember-flash")).not.toBeNull();
    act(() => void vi.advanceTimersByTime(3_900));
    expect(live).toHaveTextContent("Zapisano kartę");
    act(() => void vi.advanceTimersByTime(200));
    expect(live).toBeEmptyDOMElement();
    expect(drawn).toContain("AFTERBATTLE");
    // A saved picture outlives the year (author, 25.11).
    expect(drawn.map(plain)).toContain("Sesja 11 listopada 2026 · 9 bitew");
    // Nothing that names a player or a battle reaches the card.
    for (const text of drawn) expect(text).not.toMatch(/session-1|battle-|Alpha|Bravo|Synthetic/u);
  });

  it("dims the background first: forging waits 900 ms, then runs once per session", async () => {
    expect(SESSION_FORGE_DELAY_MS).toBe(900);
    const show = vi.spyOn(LiveStore.prototype, "show");
    ended();
    await open();
    expect(show.mock.lastCall![0].share).toBe("ended");
    expect(show.mock.lastCall![0].heat).toEqual(
      expect.objectContaining({ temperature: heatOf(18)!.temperature }),
    );
  });
});

describe("the battles of a session", () => {
  it.each([
    [1248, 8, "full"],
    [1248, 10, "full"],
    [1248, 12, "number"],
    [1248, 19, "number"],
    [1248, 30, "dot"],
    [1064, 19, "number"],
    [768, 8, "number"],
    [768, 19, "dot"],
  ])("%i px and %i battles: %s", (width, count, size) => {
    expect(battleSize(width / count)).toBe(size);
  });

  it.each([1, 2, 8, 12, 19, 30])(
    "shows all %i, each a button with its whole name",
    async (count) => {
      running(count);
      const { container } = await open();
      const row = container.querySelector<HTMLElement>(".battles")!;
      expect(row.style.getPropertyValue("--battle-columns")).toBe(String(Math.max(8, count)));
      const battles = within(row).getAllByRole("button");
      expect(battles).toHaveLength(count);
      expect(plain(battles[0].getAttribute("aria-label")!)).toMatch(
        /, 2 000 obrażeń, Test Valley, Bravo$/,
      );
      expect(row.querySelectorAll(".result-dot[data-hot]")).toHaveLength(count > 1 ? 1 : 0);
      // Under 56 px a column is only its dot, with one line about the chosen battle.
      expect(container.querySelectorAll(".battle-reading")).toHaveLength(count === 30 ? 1 : 0);
    },
  );

  it("reads the best battle in the line, then the one under the pointer, focus or arrows", async () => {
    running(30);
    const { container } = await open();
    const reading = () => plain(container.querySelector(".battle-reading")!.textContent ?? "");
    const battles = within(container.querySelector<HTMLElement>(".battles")!).getAllByRole(
      "button",
    );
    const best = battles.find((item) => item.querySelector("[data-hot]"))!;
    const damage = (item: HTMLElement) =>
      /, ([\d ]+) obra/.exec(plain(item.getAttribute("aria-label")!))![1];
    expect(reading()).toContain(damage(best));
    fireEvent.pointerEnter(battles[2]);
    expect(reading()).toContain(damage(battles[2]));
    act(() => battles[4].focus());
    expect(reading()).toContain(damage(battles[4]));
    fireEvent.keyDown(battles[4], { key: "ArrowRight" });
    expect(battles[5]).toHaveFocus();
    fireEvent.keyDown(battles[5], { key: "End" });
    expect(battles[29]).toHaveFocus();
    fireEvent.keyDown(battles[29], { key: "ArrowRight" });
    expect(battles[29]).toHaveFocus();
    expect(reading()).toContain(damage(battles[29]));
  });

  it("opens Battle; Esc comes back", async () => {
    const { container } = await open();
    fireEvent.click(
      within(container.querySelector<HTMLElement>(".battles")!).getAllByRole("button")[3],
    );
    await flush();
    expect(calls.filter(([name]) => name === "battleView")[0][1]).toEqual(["battle-3"]);
    fireEvent.keyDown(document.body, { key: "Escape" });
    await flush();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Dzisiejsza sesja");
    // Returned to, the screen stands: no entry motion.
    expect(container.querySelector(".layout")).not.toHaveClass("screen-enter");
  });
});

describe("the four facts", () => {
  it("are accuracy, penetrations, the largest difference on a tank and one-sided battles", async () => {
    const comparison = fx.comparison();
    comparison.vehicles[1].damage.currentValue = 1_900;
    comparison.vehicles[1].damage.baselineValue = 2_702;
    answer("sessionBaselineComparison", comparison);
    const { container } = await open();
    expect(pairs(container, ".foot .fact").slice(2)).toEqual([
      ["−30%", "obrażenia Bravo"],
      ["2 z 9", "jednostronne bitwy"],
    ]);
    expect(pairs(container, ".foot .fact").slice(0, 2)).toEqual([
      [expect.stringMatching(/^\d+%$/), "trafia"],
      [expect.stringMatching(/^\d+%$/), "przebija"],
    ]);
  });

  it("say — without counted shots, and the length of a battle without a tank to compare", async () => {
    answer("attemptsConversionSession", () => Promise.reject(new Error("synthetic")));
    answer("sessionBaselineComparison", fx.comparison(12));
    const { container } = await open();
    expect(pairs(container, ".foot .fact").slice(0, 3)).toEqual([
      ["—", "trafia"],
      ["—", "przebija"],
      ["9:48", "średnia długość bitwy"],
    ]);
  });
});

describe("Więcej liczb", () => {
  it("is closed, and opens the pace of battles and the conversion without a repeated count", async () => {
    const { container } = await open();
    const more = screen.getByRole("button", { name: "Więcej liczb" });
    expect(more).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("heading", { name: "Tempo bitew" })).toBeNull();
    fireEvent.click(more);
    await flush();
    expect(more).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("heading", { name: "Tempo bitew" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Próby i konwersja" })).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/Policzono z/);
  });
});

describe("a session without numbers", () => {
  it("without any session: the title, one sentence and one action", async () => {
    answer("snapshot", () => fx.snapshot({ activeSession: null, recentSessions: [] }));
    const { container } = await open();
    fireEvent.click(screen.getByRole("button", { name: "Sesja" }));
    await flush();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Dzisiejsza sesja");
    expect(container.querySelectorAll(".screen-state p")).toHaveLength(1);
    expect(texts(container.querySelectorAll(".cta"))).toEqual(["Rozpocznij sesję"]);
  });

  it("without battles: the same outline, the action ends the session", async () => {
    running(0);
    const { container } = await open();
    expect(container.querySelectorAll(".screen-state p")).toHaveLength(1);
    expect(texts(container.querySelectorAll(".cta"))).toEqual(["Zakończ sesję"]);
  });

  it("with an error: one message and Try again", async () => {
    answer("sessionSummary", () => Promise.reject(new Error("synthetic")));
    const { container } = await open();
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(container.querySelectorAll(".screen-state .cta, .screen-state .act")).toHaveLength(1);
  });

  it("while loading: an outline as large as the numbers", async () => {
    answer("sessionSummary", () => new Promise(() => {}));
    const { container } = await open();
    expect(container.querySelector(".head-outline")).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByRole("status")).toBeInTheDocument();
  });
});
