/** Start and the states of every screen in the layout of 1.1 (spec 38, stage 3). */
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "../i18n/language";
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
  return view;
};
const press = async (name: string | RegExp) => {
  fireEvent.click(screen.getByRole("button", { name }));
  await flush();
};
const made = (name: string) => calls.filter(([method]) => method === name).map(([, args]) => args);
const never = () => new Promise<never>(() => {});
const failure = { code: "database_error" };
const FAILED = "Zapis lub odczyt danych się nie powiódł";
const unconfigured = () => {
  const base = fx.snapshot();
  return fx.snapshot({
    configured: false,
    activeSession: null,
    recentSessions: [],
    sourceStatus: { ...base.sourceStatus, configured: false, gameRootDisplay: null },
  } as never);
};
const main = () => screen.getByRole("main");

beforeEach(resetBackend);
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the first start", () => {
  beforeEach(() => {
    answer("snapshot", unconfigured());
    answer("updateConsent", "unasked");
    answer("setUpdateConsent", (enabled: boolean) => (enabled ? "on" : "off"));
  });

  it("stands on the live background in the skeleton of the screens, without a card", async () => {
    const { container } = await open();
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Witaj w Afterbattle");
    expect(container.querySelector(".live")).not.toHaveAttribute("data-off");
    expect(container.querySelector(".layout .head")).not.toBeNull();
    expect(container.querySelector(".card, .button")).toBeNull();
    const steps = within(main()).getAllByRole("group");
    expect(steps.map((step) => within(step).getByRole("heading").textContent)).toEqual([
      "Folder gry",
      "Sprawdzać aktualizacje przy starcie?",
    ]);
  });

  it("has one filled action, ready once the folder is known", async () => {
    answer("detectInstallations", ["D:\\Games\\SyntheticGame"]);
    const { container } = await open();
    const filled = () => [...container.querySelectorAll<HTMLButtonElement>(".cta")];
    expect(filled().map((item) => [item.textContent, item.disabled])).toEqual([
      ["Zaczynamy", true],
    ]);
    await press("Znajdź grę");
    answer("snapshot", fx.snapshot());
    await press("Użyj tego folderu");
    expect(made("configureLocal")).toEqual([["D:\\Games\\SyntheticGame", "pl"]]);
    expect(screen.getByRole("group", { name: "Folder gry" })).toHaveTextContent(
      "C:\\Games\\SyntheticGame",
    );
    await press("Tak");
    expect(made("setUpdateConsent")).toEqual([[true]]);
    expect(screen.getByRole("button", { name: "Tak" })).toHaveAttribute("aria-pressed", "true");
    await press("Zaczynamy");
    expect(screen.getByRole("navigation")).toBeInTheDocument();
  });

  it("says once what is wrong with a folder", async () => {
    answer("pickGameFolder", "D:\\Temp\\NotAGame");
    answer("configureLocal", () => Promise.reject({ code: "game_executable_missing" }));
    await open("en");
    await press("Choose manually");
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(screen.getByRole("alert")).toHaveTextContent("This folder has no WorldOfTanks.exe file");
  });

  it("asks a player from a beta one question only", async () => {
    answer("snapshot", fx.snapshot());
    const { container } = await open();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Jedno pytanie");
    expect(within(main()).getAllByRole("group")).toHaveLength(1);
    expect(container.querySelector(".card, .button")).toBeNull();
    expect(screen.getByRole("button", { name: "Dalej" })).toBeDisabled();
    await press("Nie");
    await press("Dalej");
    expect(screen.getByRole("navigation")).toBeInTheDocument();
  });
});

describe("the app without its first answer", () => {
  it("keeps the place of a screen while it loads, then says what failed and tries again", async () => {
    answer("snapshot", never);
    const { container } = await open();
    expect(container.querySelector(".card, .skeleton")).toBeNull();
    expect(container.querySelectorAll(".head .outline-number")).toHaveLength(4);
    cleanup();
    answer("snapshot", () => Promise.reject(failure));
    const failed = await open();
    expect(failed.container.querySelector(".card")).toBeNull();
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(screen.getByRole("alert")).toHaveTextContent(FAILED);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Afterbattle");
    answer("snapshot", fx.snapshot());
    await press("Spróbuj ponownie");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

describe("Session without the game folder", () => {
  it("says it in one sentence and lets the player choose it here", async () => {
    const { container } = await open();
    await press("Sesja");
    answer("snapshot", unconfigured());
    act(() => emit({ name: "data-changed" }));
    await flush();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Wskaż folder gry");
    expect(container.querySelector(".page .card, .page .button")).toBeNull();
    expect(container.querySelectorAll(".screen-state > p")).toHaveLength(1);
    answer("pickGameFolder", "E:\\SyntheticGame");
    await press("Wskaż ręcznie");
    expect(made("configureLocal")).toEqual([["E:\\SyntheticGame", "pl"]]);
  });
});

describe("reading the replays", () => {
  const progress = { done: 1_250, total: 2_013, finished: false, cancelled: false };

  it("shows how far it is in one line and stops on a click", async () => {
    const { container } = await open();
    await press("Sesja");
    act(() => emit({ name: "import-progress", payload: progress }));
    await flush();
    const line = container.querySelector<HTMLElement>(".import-line")!;
    expect(line.closest(".card")).toBeNull();
    expect(plain(line.textContent ?? "")).toContain("1 250 z 2 013");
    expect(within(line).getByRole("progressbar")).toHaveAttribute("aria-valuenow", "62");
    answer("cancelImport", () => Promise.reject(failure));
    await press("Zatrzymaj odczyt");
    expect(screen.getAllByRole("alert")).toHaveLength(1);
  });
});

/** Every rebuilt screen: a title, one sentence, at most one action; no card in any state. */
describe.each([
  ["Przegląd", null, ["recentTotals"]],
  ["Sesja", null, ["sessionSummary"]],
  ["Cele", null, ["weeklyReport"]],
  ["Historia", null, ["damastSessions", "historyTotals"]],
  ["Historia", "Bitwy", ["battleHistory", "historyTotals"]],
] as const)("%s %s", (page, view, queries) => {
  const go = async () => {
    const opened = await open();
    await press(page);
    if (view) {
      fireEvent.click(screen.getByRole("tab", { name: view }));
      await flush();
    }
    return opened.container;
  };

  it("keeps its title and its place while it loads", async () => {
    for (const query of queries) answer(query, never);
    const container = await go();
    expect(screen.getByRole("heading", { level: 1 }).textContent).not.toBe("");
    expect(container.querySelector(".page .outline")).not.toBeNull();
    expect(container.querySelector(".page .card, .page .skeleton")).toBeNull();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("says once what failed, with one way to try again", async () => {
    for (const query of queries) answer(query, () => Promise.reject(failure));
    const container = await go();
    expect(screen.getByRole("heading", { level: 1 }).textContent).not.toBe("");
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(screen.getByRole("alert")).toHaveTextContent(FAILED);
    expect(screen.getAllByRole("button", { name: "Spróbuj ponownie" })).toHaveLength(1);
    expect(container.querySelector(".page .card")).toBeNull();
    for (const query of queries) answer(query, undefined);
  });

  it("is empty with one sentence and at most one filled action", async () => {
    answer("snapshot", fx.snapshot({ activeSession: null, recentSessions: [] }));
    answer("recentTotals", fx.recentTotals(0));
    answer("historyTotals", { ...fx.historyTotals(), battles: 0, sessions: 0 });
    answer("damastSessions", fx.damastPage([]));
    answer("battleHistory", { items: [], nextCursor: null });
    answer("weeklyReport", { ...fx.weeklyReport(), goals: [] });
    const container = await go();
    expect(screen.getByRole("heading", { level: 1 }).textContent).not.toBe("");
    expect(container.querySelectorAll(".page .screen-state > p")).toHaveLength(1);
    expect(container.querySelectorAll(".page .cta").length).toBeLessThanOrEqual(1);
    expect(container.querySelector(".page .card")).toBeNull();
    // The background is as usual: nothing has a temperature yet.
    expect(container.querySelector(".page .ember-hot, .page [data-temp]")).toBeNull();
  });
});
