/** The number that travels (spec 38, 4C): every way to a battle or a session, and back. */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetTiles } from "../features/damast/tiles";
import { LanguageProvider } from "../i18n/language";
import { settleTravel } from "../lib/viewTransition";
import { answer, resetBackend } from "../test/backend";
import * as fx from "../test/fixtures";
import { fakeTransitions, reduceMotion, type FakeTransitions } from "../test/transitions";
import { plain } from "../test/text";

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

let fake: FakeTransitions;
const flush = async () => {
  for (let index = 0; index < 12; index++) await act(async () => Promise.resolve());
};
const press = async (name: string) => {
  fireEvent.click(screen.getByRole("button", { name }));
  await flush();
};
const start = async () => {
  render(
    <LanguageProvider initial="pl">
      <App />
    </LanguageProvider>,
  );
  await flush();
};
const ended = () =>
  fx.snapshot({
    activeSession: null,
    recentSessions: [fx.session({ id: "session-0", status: "ended", endedAt: fx.NOW })],
  });
/** Whether a screen is on screen, not kept behind a battle. */
const shown = (selector: string) =>
  [...document.querySelectorAll<HTMLElement>(selector)].filter(
    (element) => element.closest('[style*="display: none"]') === null,
  );
const onBattle = () => shown('[data-screen="battle"]').length === 1;
const hero = () => plain(shown(".hero > .big")[0].textContent!);
/** Clicks as a mouse does: the button has the focus. */
const click = async (button: HTMLElement) => {
  button.focus();
  fireEvent.click(button);
  await flush();
};
const settled = async () => {
  await fake.update();
  await flush();
  await fake.finish();
};

/** The ways to a battle: how to get to the list, and its buttons. */
const lists: [string, () => Promise<void>, string][] = [
  ["Session", async () => undefined, ".battle"],
  ["Overview", () => press("Przegląd"), ".battle"],
  [
    "History",
    async () => {
      await press("Historia");
      fireEvent.click(screen.getByRole("tab", { name: "Bitwy" }));
      await flush();
    },
    ".hrow",
  ],
];

beforeEach(() => {
  resetBackend();
  resetTiles();
  Object.assign(URL, { createObjectURL: () => "blob:plate" });
  answer("battleView", (id: string) => {
    const index = Number(id.split("-")[1]);
    return fx.battleDetail({
      view: { battle: fx.battle(index), feedback: [] },
      previousBattleId: index > 0 ? `battle-${index - 1}` : null,
      nextBattleId: `battle-${index + 1}`,
    });
  });
  vi.stubGlobal("scrollTo", (_: number, top: number) => {
    Object.defineProperty(window, "scrollY", { value: top, configurable: true, writable: true });
  });
  window.scrollTo(0, 0);
  reduceMotion(false);
  fake = fakeTransitions();
});
afterEach(() => {
  settleTravel();
  cleanup();
  fake.restore();
  vi.unstubAllGlobals();
});

describe.each(lists)("a battle opened from %s", (_, list, buttons) => {
  /** Opens the list, scrolls it and clicks its third battle. */
  const open = async () => {
    await start();
    await list();
    window.scrollTo(0, 340);
    const button = shown(buttons)[2];
    const number = plain(button.querySelector(".big")!.textContent!);
    await click(button);
    return { button, number };
  };

  it("takes its damage to the huge number and back to where it was", async () => {
    const { button, number } = await open();
    expect(fake.named()).toEqual([["liczba", number]]);
    await fake.update();
    await flush();
    expect(onBattle()).toBe(true);
    expect(hero()).toBe(number);
    expect(shown(".hero > .big")[0].style.viewTransitionName).toBe("liczba");
    expect(fake.named()).toEqual([["liczba", number]]);
    expect(window.scrollY).toBe(0);
    // The head stands, the rest of the screen comes in.
    expect(shown(".head")[0]).toHaveAttribute("data-still");
    await fake.finish();
    expect(fake.named()).toEqual([]);

    await press("Wróć");
    expect(document.documentElement.dataset.travel).toBe("back");
    expect(shown(".hero > .big")[0].style.viewTransitionName).toBe("liczba");
    await fake.update();
    expect(fake.named()).toEqual([["liczba", number]]);
    expect(button.querySelector<HTMLElement>(".big")!.style.viewTransitionName).toBe("liczba");
    expect(onBattle()).toBe(false);
    expect(window.scrollY).toBe(340);
    expect(button).toHaveFocus();
    await fake.finish();
    expect(fake.named()).toEqual([]);
    expect(fake.start).toHaveBeenCalledTimes(2);
  });

  it("goes back the same way with Esc", async () => {
    const { button } = await open();
    await settled();
    fireEvent.keyDown(document.body, { key: "Escape" });
    await settled();
    expect(onBattle()).toBe(false);
    expect(button).toHaveFocus();
    expect(window.scrollY).toBe(340);
    expect(fake.start).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["without the API", () => fake.restore()],
    ["with reduced motion", () => reduceMotion(true)],
  ])("comes and goes at once %s", async (_name, change) => {
    change();
    const { button } = await open();
    expect(onBattle()).toBe(true);
    await press("Wróć");
    expect(onBattle()).toBe(false);
    expect(button).toHaveFocus();
    expect(window.scrollY).toBe(340);
    expect(fake.start).not.toHaveBeenCalled();
    expect(document.documentElement.dataset.travel).toBeUndefined();
  });

  it("opens at once from outside the window", async () => {
    await start();
    await list();
    const button = shown(buttons)[2];
    fake.outside.add(plain(button.querySelector(".big")!.textContent!));
    await click(button);
    expect(onBattle()).toBe(true);
    expect(fake.start).not.toHaveBeenCalled();
  });
});

describe("the list behind a battle", () => {
  it("keeps what was loaded and chosen", async () => {
    await start();
    await lists[2][1]();
    answer("battleHistory", () => ({
      ...fx.historyPage(3),
      items: fx.historyPage(14).items.slice(12),
    }));
    // A row of the first page is still there after the answers changed: nothing was read again.
    const rows = shown(".hrow").length;
    await click(shown(".hrow")[1]);
    await settled();
    await press("Wróć");
    await settled();
    expect(shown(".hrow")).toHaveLength(rows);
    expect(screen.getByRole("tab", { name: "Bitwy" })).toHaveAttribute("aria-selected", "true");
  });

  it("is left for good by the menu", async () => {
    await start();
    await click(shown(".battle")[1]);
    await settled();
    await press("Cele");
    expect(document.querySelectorAll(".screen")).toHaveLength(1);
    expect(fake.start).toHaveBeenCalledTimes(1);
  });

  it("has only its own Esc and background: a battle's stay with the battle", async () => {
    await start();
    await click(shown(".battle")[1]);
    await settled();
    expect(shown(".screen")).toHaveLength(1);
    expect(document.querySelectorAll(".screen")).toHaveLength(2);
    fireEvent.keyDown(document.body, { key: "Escape" });
    await settled();
    expect(document.querySelectorAll(".screen")).toHaveLength(1);
  });
});

describe("the neighbours of a battle", () => {
  it("open without a transition; the way back leads to the battle now shown", async () => {
    await start();
    const clicked = shown(".battle")[2];
    const next = shown(".battle")[3];
    await click(clicked);
    await settled();
    await press("Następna");
    expect(fake.start).toHaveBeenCalledTimes(1);
    expect(hero()).toBe(plain(next.querySelector(".big")!.textContent!));
    await press("Wróć");
    await fake.update();
    expect(next.querySelector<HTMLElement>(".big")!.style.viewTransitionName).toBe("liczba");
    expect(next).toHaveFocus();
  });

  it("outside the list: back at once, to the clicked battle", async () => {
    await start();
    const clicked = shown(".battle")[8];
    await click(clicked);
    await settled();
    await press("Następna");
    await press("Wróć");
    await fake.update();
    await flush();
    expect(onBattle()).toBe(false);
    expect(clicked).toHaveFocus();
  });
});

describe("a second click", () => {
  it("does not lose the first: Esc before the battle is on screen", async () => {
    await start();
    const button = shown(".battle")[2];
    await click(button);
    expect(onBattle()).toBe(false);
    // The battle is not there yet: the menu wins, and nothing comes back later.
    await press("Historia");
    expect(fake.skipped(0)).toBe(true);
    expect(screen.getByRole("heading", { level: 1, name: "Historia" })).toBeInTheDocument();
    await fake.update(0);
    await flush();
    await fake.finish(0);
    expect(onBattle()).toBe(false);
    expect(screen.getByRole("heading", { level: 1, name: "Historia" })).toBeInTheDocument();
    expect(fake.named()).toEqual([]);
  });

  it("opens the battle clicked last", async () => {
    await start();
    const [first, second] = shown(".battle");
    await click(first);
    await click(second);
    await fake.update(0);
    if (fake.start.mock.calls.length > 1) await fake.update(1);
    await flush();
    expect(hero()).toBe(plain(second.querySelector(".big")!.textContent!));
    expect(fake.skipped(0)).toBe(true);
  });

  it("goes back with Esc during the transition, once", async () => {
    await start();
    const button = shown(".battle")[2];
    await click(button);
    await fake.update();
    await flush();
    fireEvent.keyDown(document.body, { key: "Escape" });
    fireEvent.keyDown(document.body, { key: "Escape" });
    await flush();
    expect(fake.skipped(0)).toBe(true);
    await fake.update();
    await flush();
    await fake.finish(0);
    await fake.finish();
    expect(onBattle()).toBe(false);
    expect(button).toHaveFocus();
    expect(fake.named()).toEqual([]);
    expect(document.documentElement.dataset.travel).toBeUndefined();
  });
});

describe("a session opened from its plate", () => {
  it("takes the average and the plate from History", async () => {
    answer("damastSession", (id: string) =>
      fx.damastSessions(2).find((item) => item.session.id === id),
    );
    answer("sessionSummary", (id: string) => ({
      ...fx.summary(),
      session: fx.session({ id, status: "ended", endedAt: fx.NOW }),
    }));
    await start();
    await press("Historia");
    const tile = shown(".damast-tile")[0];
    const number = plain(tile.querySelector(".big")!.textContent!);
    await click(tile);
    expect(fake.named().map(([name]) => name)).toEqual(["plyta", "liczba"]);
    expect(tile.querySelector<HTMLElement>("img")!.style.viewTransitionName).toBe("plyta");
    await fake.update();
    await flush();
    expect(shown(".hero > .big")[0].style.viewTransitionName).toBe("liczba");
    const plate = shown(".session-plate .damast-plate")[0];
    expect(plate.style.viewTransitionName).toBe("plyta");
    // Never an empty rectangle: until the large plate is drawn it is the small one, stretched.
    expect(plate.style.backgroundImage).toContain("blob:plate");
    expect(number).not.toBe("");
    await fake.finish();
    expect(fake.named()).toEqual([]);
  });

  it("takes them from Overview when the plate was forged before", async () => {
    answer("snapshot", ended);
    await start();
    await press("Przegląd");
    await click(shown(".session-slab")[0]);
    expect(fake.named().map(([name]) => name)).toEqual(["liczba", "plyta"]);
    await settled();
    expect(shown(".session-plate")).toHaveLength(1);
    expect(fake.named()).toEqual([]);
  });

  it("is forged without a transition when it never was", async () => {
    answer("snapshot", ended);
    answer("damastTile", () => new ArrayBuffer(0));
    await start();
    await press("Przegląd");
    await click(shown(".session-slab")[0]);
    expect(fake.start).not.toHaveBeenCalled();
    expect(shown(".session-plate")).toHaveLength(1);
  });

  it("opens the running session, and one from the thermogram, at once", async () => {
    await start();
    await press("Przegląd");
    await click(shown(".session-slab")[0]);
    expect(fake.start).not.toHaveBeenCalled();
    expect(shown(".battles")).toHaveLength(1);
    await press("Historia");
    await click(shown(".thermo button")[0]);
    expect(fake.start).not.toHaveBeenCalled();
  });
});

describe("a battle opened from Tanks", () => {
  it("comes and goes without a transition, back to the same place", async () => {
    await start();
    await press("Czołgi");
    window.scrollTo(0, 500);
    const [bar] = shown("main .tank-bar");
    await click(bar);
    expect(onBattle()).toBe(true);
    await press("Wróć");
    expect(onBattle()).toBe(false);
    expect(fake.start).not.toHaveBeenCalled();
    expect(bar).toHaveFocus();
    expect(window.scrollY).toBe(500);
  });
});
