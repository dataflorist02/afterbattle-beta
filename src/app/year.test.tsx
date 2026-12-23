/** History → "Rok 2026" (spec 38, stage 7): the blade of a year, its weeks, months and facts. */
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "../i18n/language";
import { answer, calls, resetBackend } from "../test/backend";
import * as fx from "../test/fixtures";
import { LoadedImage } from "../test/loadedImage";
import { plain } from "../test/text";
import type { Language, YearBlade } from "../types";

const rendered = vi.hoisted(() => ({ still: vi.fn() }));
vi.mock("../api", async (original) => {
  const { mockApi } = await import("../test/backend");
  return mockApi(await original<{ api: object }>());
});
vi.mock("../features/damast/engine", () => ({ renderStill: rendered.still }));
const { App } = await import("./App");

const flush = async () => {
  for (let index = 0; index < 20; index++) await act(async () => Promise.resolve());
};
const history = async (language: Language = "pl") => {
  const view = render(
    <LanguageProvider initial={language}>
      <App />
    </LanguageProvider>,
  );
  await flush();
  fireEvent.click(screen.getByRole("button", { name: language === "pl" ? "Historia" : "History" }));
  await flush();
  return view;
};
const open = async (language: Language = "pl", year = 2026) => {
  const view = await history(language);
  fireEvent.click(
    screen.getByRole("tab", { name: language === "pl" ? `Rok ${year}` : `Year ${year}` }),
  );
  await flush();
  return view;
};
const pairs = (container: Element, selector: string) =>
  [...container.querySelectorAll(selector)].map((item) =>
    [...item.children].map((part) => plain(part.textContent ?? "")),
  );
/** The arguments of every call of a command. */
const asked = (name: string) => calls.filter(([called]) => called === name).map(([, args]) => args);
const only = (change: Partial<YearBlade>) =>
  answer("yearBlade", (year: unknown) => ({ ...fx.yearBlade(year as number), ...change }));

/** A canvas that only counts what it is asked for. */
function canvases() {
  const texts: string[] = [];
  const context = new Proxy({} as Record<string | symbol, unknown>, {
    get(target, name) {
      if (name in target) return target[name];
      if (name === "measureText") return (text: string) => ({ width: text.length * 10 });
      if (String(name).endsWith("Gradient")) return () => ({ addColorStop() {} });
      if (name === "createImageData")
        return (width: number, height: number) => ({
          data: new Uint8ClampedArray(width * height * 4),
        });
      return (text: unknown) => void (name === "fillText" && texts.push(plain(String(text))));
    },
    set: (target, name, value) => ((target[name] = value), true),
  });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as never);
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((done) =>
    done({ arrayBuffer: async () => new Uint8Array([0x89, 0x50]).buffer } as Blob),
  );
  return texts;
}

beforeEach(() => {
  vi.setSystemTime(fx.NOW);
  resetBackend();
  rendered.still.mockReset();
  rendered.still.mockImplementation(async (_plate: unknown, width: number, height: number) => ({
    id: 1,
    pixels: new Uint8ClampedArray(width * height * 4),
  }));
  vi.stubGlobal("Image", LoadedImage);
  answer("bladeYears", [2026]);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("The view of a year", () => {
  it("is the third view of History, only with a year of ten sessions", async () => {
    answer("bladeYears", []);
    const { unmount } = await history();
    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["Sesje", "Bitwy"]);
    unmount();
    answer("bladeYears", [2026]);
    await history();
    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual([
      "Sesje",
      "Bitwy",
      "Rok 2026",
    ]);
    // The blade is not asked for before its view is open.
    expect(asked("yearBlade")).toHaveLength(0);
  });

  it("shows the numbers of the year", async () => {
    const { container } = await open();
    expect(asked("yearBlade")).toEqual([[2026]]);
    const { battles } = fx.yearBlade(2026).totals;
    expect(pairs(container, ".hero")).toEqual([[plain(battles.toLocaleString("pl-PL")), "bitwy"]]);
    expect(pairs(container, ".head-numbers > div")).toEqual([
      ["151", "sesji"],
      ["54%", "wygranych"],
      ["2 218", "WN8"],
      ["116 h", "w bitwach"],
    ]);
    expect(plain(container.querySelector(".head-facts")!.textContent!)).toBe("do 12 listopada");
  });

  it("leaves out what it does not know", async () => {
    only({ lifeSeconds: null, totals: { ...fx.yearBlade(2026).totals, wn8: null } });
    const { container } = await open();
    expect(pairs(container, ".head-numbers > div").map(([, label]) => label)).toEqual([
      "sesji",
      "wygranych",
    ]);
  });

  it("shows the battles of every week and reads them out", async () => {
    const { container } = await open();
    const chart = screen.getByRole("group", { name: "Bitwy w tygodniach" });
    const bars = within(chart).getAllByRole("img");
    expect(bars).toHaveLength(fx.yearBlade(2026).weeks.length);
    expect(bars.filter((bar) => bar.tabIndex === 0)).toHaveLength(1);
    fireEvent.focus(bars[1]);
    expect(plain(container.querySelector(".year-reading")!.textContent!)).toBe(
      "od 5 stycznia, 9 bitew, cieplej niż zwykle",
    );
    expect(plain(bars[1].getAttribute("aria-label")!)).toContain("9 bitew");
    fireEvent.pointerLeave(chart);
    expect(container.querySelector(".year-reading")!.textContent).toBe("");
  });

  it("gives no temperature to a week of one or two battles", async () => {
    only({ weeks: fx.yearBlade(2026).weeks.map((week) => ({ ...week, countedBattles: 2 })) });
    await open();
    for (const bar of within(
      screen.getByRole("group", { name: "Bitwy w tygodniach" }),
    ).getAllByRole("img"))
      expect(bar.getAttribute("aria-label")).not.toMatch(/zwykle/u);
  });

  it("shows the battles of every month, and none for the months to come", async () => {
    const { container } = await open();
    const months = pairs(container, ".year-months > *");
    expect(months).toHaveLength(12);
    expect(months[0]).toEqual([String(fx.yearBlade(2026).months[0]), "sty"]);
    expect(months[11]).toEqual(["—", "gru"]);
  });

  it("shows four facts and saves the blade", async () => {
    canvases();
    const { container } = await open();
    const blade = fx.yearBlade(2026);
    const most = Math.max(...blade.months);
    const name = ["w styczniu", "w lutym", "w marcu", "w kwietniu", "w maju", "w czerwcu"]
      .concat(["w lipcu", "w sierpniu", "we wrześniu", "w październiku", "w listopadzie"])
      .concat("w grudniu")[blade.months.indexOf(most)];
    expect(pairs(container, ".foot .fact")).toEqual([
      ["6 303", expect.stringMatching(/^najlepsza bitwa \d+ września$/u)],
      ["Alpha", "306 bitew"],
      ["+1%", "obrażenia w drugim półroczu"],
      [String(most), `najwięcej bitew ${name}`],
    ]);
    fireEvent.click(screen.getByRole("button", { name: "Zapisz klingę" }));
    await flush();
    const [[year, png]] = asked("exportYearBlade");
    expect(year).toBe(2026);
    expect(png).toBeInstanceOf(Uint8Array);
    expect(screen.getByText("Zapisano klingę")).toBeInTheDocument();
  });

  it("has the average damage of the year until both halves can be compared", async () => {
    only({ secondHalf: null });
    const { container } = await open();
    expect(pairs(container, ".foot .fact")[2][1]).toBe("średnie obrażenia");
  });

  it("draws the pattern once for the same year", async () => {
    canvases();
    await open();
    fireEvent.click(screen.getByRole("tab", { name: "Bitwy" }));
    await flush();
    fireEvent.click(screen.getByRole("tab", { name: "Rok 2026" }));
    await flush();
    expect(rendered.still.mock.calls.length).toBeLessThanOrEqual(1);
    expect(screen.getByRole("img", { name: "Klinga roku 2026" })).toBeInTheDocument();
  });

  it("chooses another year when there is more than one", async () => {
    answer("bladeYears", [2026, 2024]);
    await open();
    const years = screen.getByRole("group", { name: "Rok" });
    expect(within(years).getByRole("button", { name: "2026" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    fireEvent.click(within(years).getByRole("button", { name: "2024" }));
    await flush();
    expect(asked("yearBlade").at(-1)).toEqual([2024]);
    expect(screen.getByRole("tab", { name: "Rok 2024" })).toHaveAttribute("aria-selected", "true");
    // A whole year has no "until".
    expect(screen.queryByText(/^do /u)).not.toBeInTheDocument();
  });

  it("says what went wrong and tries again", async () => {
    answer("yearBlade", () => Promise.reject({ code: "database_unavailable" }));
    await open();
    expect(screen.getByRole("alert")).toBeInTheDocument();
    answer("yearBlade", (year: unknown) => fx.yearBlade(year as number));
    fireEvent.click(screen.getByRole("button", { name: "Spróbuj ponownie" }));
    await flush();
    expect(screen.getByText("w bitwach")).toBeInTheDocument();
  });

  it("speaks English", async () => {
    const { container } = await open("en");
    expect(pairs(container, ".head-numbers > div").map(([, label]) => label)).toEqual([
      "sessions",
      "wins",
      "WN8",
      "in battles",
    ]);
    expect(screen.getByRole("button", { name: "Save blade" })).toBeInTheDocument();
    expect(pairs(container, ".foot .fact")[2][1]).toBe("damage in the second half");
  });
});

describe("The picture of a year", () => {
  it("is 1600 × 900 with numbers only: no tank, no id, no nickname", async () => {
    const texts = canvases();
    await open();
    texts.length = 0;
    fireEvent.click(screen.getByRole("button", { name: "Zapisz klingę" }));
    await flush();
    expect(texts).toEqual(
      expect.arrayContaining(["Rok 2026", "bitwy", "151", "sesji", "116 h", "6 303", "sty"]),
    );
    expect(texts.join(" ")).not.toMatch(/Alpha|synth|101/u);
  });
});
