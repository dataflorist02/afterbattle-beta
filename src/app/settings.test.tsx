/** Settings in the layout of 1.1 (spec 38, stage 3): the groups are the title, options are rows. */
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "../i18n/language";
import { SAVED_SHOW_MS } from "../lib/motion";
import { APP_VERSION } from "../release";
import { answer, calls, resetBackend } from "../test/backend";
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
const press = async (name: string | RegExp) => {
  fireEvent.click(screen.getByRole("button", { name }));
  await flush();
};
const tab = async (name: string) => {
  fireEvent.click(screen.getByRole("tab", { name }));
  await flush();
};
const open = async (group?: string, language: Language = "pl") => {
  const view = render(
    <LanguageProvider initial={language}>
      <App />
    </LanguageProvider>,
  );
  await flush();
  await press(language === "pl" ? "Ustawienia" : "Settings");
  if (group) await tab(group);
  return view;
};
const panel = () => screen.getByRole("tabpanel");
/** The options of the open group: the name and the line under it. */
const rows = () =>
  [...panel().querySelectorAll(".setting")].map((row) => [
    plain(row.querySelector(".setting-label")?.textContent ?? ""),
    plain(row.querySelector(".setting-desc")?.textContent ?? ""),
  ]);
const made = (name: string) => calls.filter(([method]) => method === name).map(([, args]) => args);
const report = (database: object) => JSON.stringify({ database });
const wn8 = (changes: object, xvmEnabled = true) => {
  const base = fx.snapshot();
  return fx.snapshot({
    advancedStatus: { ...base.advancedStatus, xvmEnabled },
    wn8Presentation: {
      ...base.wn8Presentation,
      expectedValues: { ...base.wn8Presentation.expectedValues, ...changes },
    },
  } as never);
};

beforeEach(() => {
  resetBackend();
  answer("diagnostics", report({ battles: 1_017, sessions: 151, sizeBytes: 24 * 1024 * 1024 }));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("Settings: the groups are the title", () => {
  const GROUPS = ["Gra", "Ty", "Dane", "Prywatność", "O aplikacji"];

  it("shows one group at a time, starting with the game", async () => {
    await open();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Ustawienia");
    const tabs = within(screen.getByRole("tablist", { name: "Ustawienia" })).getAllByRole("tab");
    expect(tabs.map((item) => item.textContent)).toEqual(GROUPS);
    expect(tabs.map((item) => item.getAttribute("aria-selected"))).toEqual([
      "true",
      "false",
      "false",
      "false",
      "false",
    ]);
    expect(panel()).toHaveAccessibleName("Gra");
    await tab("Dane");
    expect(panel()).toHaveAccessibleName("Dane");
    expect(screen.queryByText("Folder gry")).not.toBeInTheDocument();
  });

  it("moves between the groups with the arrows, Home and End", async () => {
    await open();
    const key = async (name: string) => {
      fireEvent.keyDown(document.activeElement!, { key: name });
      await flush();
      return document.activeElement!.textContent;
    };
    screen.getByRole("tab", { name: "Gra" }).focus();
    expect(await key("ArrowRight")).toBe("Ty");
    expect(await key("End")).toBe("O aplikacji");
    expect(await key("ArrowRight")).toBe("Gra");
    expect(await key("ArrowLeft")).toBe("O aplikacji");
    expect(await key("Home")).toBe("Gra");
  });

  it("has rows without cards, each with a name and one line", async () => {
    const { container } = await open();
    for (const group of GROUPS) {
      await tab(group);
      expect(container.querySelector(".workspace .card")).toBeNull();
      expect(rows().length, group).toBeGreaterThan(0);
      for (const [name, line] of rows()) {
        expect(name, group).not.toBe("");
        expect(line, name).not.toBe("");
      }
    }
  });

  it("has no temperature and no hot spot", async () => {
    const { container } = await open();
    for (const group of GROUPS) {
      await tab(group);
      expect(container.querySelector(".page [data-temp], .page .ember-hot")).toBeNull();
    }
  });
});

describe("Settings: the game", () => {
  it("shows the folder and saves new battles", async () => {
    await open();
    expect(rows()).toEqual([
      ["Folder gry", "C:\\Games\\SyntheticGame"],
      ["Zapisywanie bitew", "Nowe bitwy trafiają do bazy po zakończeniu."],
    ]);
    const saving = screen.getByRole("checkbox", { name: "Zapisywanie bitew" });
    expect(saving).toBeChecked();
    fireEvent.click(saving);
    await flush();
    expect(made("pause")).toHaveLength(1);
  });

  it("resumes when saving is paused", async () => {
    const base = fx.snapshot();
    answer(
      "snapshot",
      fx.snapshot({ sourceStatus: { ...base.sourceStatus, paused: true } } as never),
    );
    await open();
    expect(rows()[1]).toEqual(["Zapisywanie bitew", "Wstrzymane do czasu wznowienia."]);
    fireEvent.click(screen.getByRole("checkbox", { name: "Zapisywanie bitew" }));
    await flush();
    expect(made("resume")).toHaveLength(1);
  });

  it("finds the game or takes the folder chosen by hand", async () => {
    answer("detectInstallations", ["D:\\Games\\SyntheticGame"]);
    answer("pickGameFolder", "E:\\SyntheticGame");
    await open();
    await press("Znajdź grę");
    await press("Użyj tego folderu");
    expect(made("configureLocal").at(-1)).toEqual(["D:\\Games\\SyntheticGame", "pl"]);
    await press("Wskaż inny");
    expect(made("configureLocal").at(-1)).toEqual(["E:\\SyntheticGame", "pl"]);
    expect(screen.getByText("Zapisano")).toBeInTheDocument();
  });

  it("asks for the folder when there is none", async () => {
    const base = fx.snapshot();
    answer(
      "snapshot",
      fx.snapshot({
        sourceStatus: { ...base.sourceStatus, configured: false, gameRootDisplay: null },
      } as never),
    );
    await open();
    expect(rows()).toEqual([["Folder gry", "Nie wybrano folderu gry."]]);
    expect(screen.getByRole("button", { name: "Wskaż folder gry" })).toBeEnabled();
  });
});

describe("Settings: you", () => {
  it("changes the language at once", async () => {
    await open("Ty");
    fireEvent.click(screen.getByRole("radio", { name: "English" }));
    await flush();
    expect(made("updatePreferences")).toEqual([["en", 60]]);
    expect(panel()).toHaveAccessibleName("You");
    expect(screen.getByText("Saved")).toBeInTheDocument();
  });

  it("says when a session ends and changes it after a click", async () => {
    await open("Ty");
    expect(rows()).toEqual([
      ["Język", "Wszystkie ekrany"],
      ["Koniec sesji", "Po 60 minutach bez bitwy"],
    ]);
    expect(screen.queryByRole("spinbutton")).not.toBeInTheDocument();
    await press("Zmień");
    const minutes = screen.getByRole("spinbutton", { name: "Minuty bez bitwy" });
    expect(minutes).toHaveFocus();
    // The limits of the backend, which cuts anything outside them (15 to 240).
    expect(minutes).toHaveAttribute("min", "15");
    expect(minutes).toHaveAttribute("max", "240");
    fireEvent.change(minutes, { target: { value: "45" } });
    expect(made("updatePreferences")).toEqual([]);
    fireEvent.keyDown(minutes, { key: "Enter" });
    await flush();
    expect(made("updatePreferences")).toEqual([["pl", 45]]);
    expect(rows()[1]).toEqual(["Koniec sesji", "Po 45 minutach bez bitwy"]);
    expect(screen.getByRole("button", { name: "Zmień" })).toHaveFocus();
  });

  it.each(["5", "300", "20.5", ""])("does not save %s", async (value) => {
    await open("Ty");
    await press("Zmień");
    fireEvent.change(screen.getByRole("spinbutton"), { target: { value } });
    fireEvent.blur(screen.getByRole("spinbutton"));
    await flush();
    expect(made("updatePreferences")).toEqual([]);
    expect(rows()[1][1]).toBe("Po 60 minutach bez bitwy");
  });

  it("leaves the number as it was after Escape", async () => {
    await open("Ty");
    await press("Zmień");
    fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "90" } });
    fireEvent.keyDown(screen.getByRole("spinbutton"), { key: "Escape" });
    await flush();
    expect(made("updatePreferences")).toEqual([]);
    expect(screen.getByRole("button", { name: "Zmień" })).toHaveFocus();
  });

  it("lets 'Zapisano' go out after a while", async () => {
    await open("Ty");
    vi.useFakeTimers();
    fireEvent.click(screen.getByRole("radio", { name: "English" }));
    await flush();
    const saved = screen.getByText("Saved").closest("[role=status]")!;
    expect(saved).toHaveAttribute("data-shown", "true");
    act(() => void vi.advanceTimersByTime(SAVED_SHOW_MS));
    expect(saved).toHaveAttribute("data-shown", "false");
  });
});

describe("Settings: data", () => {
  const numbers = () =>
    [...panel().querySelectorAll(".head-numbers > div")].map((item) =>
      [...item.children].map((part) => plain(part.textContent ?? "")),
    );

  it("counts the battles, the sessions and the room on the disk", async () => {
    await open("Dane");
    expect(numbers()).toEqual([
      ["1 017", "bitew w bazie"],
      ["151", "sesji"],
      ["24 MB", "na dysku"],
    ]);
  });

  it.each([
    [1, 1, 200_000, ["bitwa w bazie", "sesja"], "1 MB"],
    [2, 3, 1_600_000, ["bitwy w bazie", "sesje"], "2 MB"],
  ] as const)("declines them for %i and %i", async (battles, sessions, sizeBytes, words, size) => {
    answer("diagnostics", report({ battles, sessions, sizeBytes }));
    await open("Dane");
    expect(numbers().map(([, label]) => label)).toEqual([...words, "na dysku"]);
    expect(numbers()[2][0]).toBe(size);
  });

  it("keeps their place while they load, and drops it when they do not come", async () => {
    answer("diagnostics", () => new Promise(() => {}));
    await open("Dane");
    expect(panel().querySelectorAll(".head-numbers .outline")).toHaveLength(3);
    cleanup();
    answer("diagnostics", () => Promise.reject({ code: "database_error" }));
    await open("Dane");
    expect(panel().querySelector(".head-numbers")).toBeNull();
    expect(screen.getByRole("button", { name: "Odczytaj wszystkie powtórki" })).toBeEnabled();
  });

  it("reads the history again, refreshes WN8 and shows the vehicle catalog", async () => {
    await open("Dane");
    expect(rows()).toEqual([
      ["Odczyt historii", "Czyta od nowa wszystkie powtórki z folderu gry."],
      [
        "Dane WN8",
        "Wartości XVM z 11 listopada. Raz na dobę pobiera publiczny plik, niczego nie wysyła.",
      ],
      ["Katalog pojazdów", "Klasy pojazdów odczytane z plików gry."],
    ]);
    await press("Odczytaj wszystkie powtórki");
    expect(made("startImport")).toHaveLength(1);
    await press("Odśwież dane WN8");
    expect(made("refreshExpectedValues")).toHaveLength(1);
    expect(plain(panel().textContent ?? "")).toContain("klient 2.0 · 1 270 pojazdów");
    const toggle = screen.getByRole("checkbox", { name: "Dane WN8" });
    expect(toggle).toBeChecked();
    fireEvent.click(toggle);
    await flush();
    expect(made("setXvmEnabled")).toEqual([[false]]);
  });

  it("shows what the rebuild of the history did", async () => {
    answer(
      "diagnostics",
      report({
        rebuildReport: {
          recalculated: 123,
          notRandom: 0,
          withoutReplay: 2,
          conflicts: 1,
          skippedPartial: 503,
          skippedEmptySessions: 14,
        },
      }),
    );
    await open("Dane");
    const counts = [...panel().querySelectorAll(".setting:has(button) .setting-state")]
      .slice(0, 2)
      .map((line) => [...line.children].map((part) => plain(part.textContent ?? "")));
    expect(counts).toEqual([
      [
        "Przeliczenie historii",
        "123 przeliczone",
        "0 pominiętych nielosowych",
        "2 bez pliku",
        "1 konflikt",
      ],
      ["W kopii zapasowej", "503 niepełne zapisy", "14 pustych sesji"],
    ]);
  });

  it("says that WN8 is off, or that nothing was downloaded yet", async () => {
    answer("snapshot", wn8({}, false));
    await open("Dane");
    expect(rows()[1]).toEqual(["Dane WN8", "Wyłączone. WN8 nie pojawia się na ekranach."]);
    expect(screen.queryByRole("button", { name: "Odśwież dane WN8" })).not.toBeInTheDocument();
    cleanup();
    answer("snapshot", wn8({ sourceVersion: null }));
    await open("Dane");
    expect(rows()[1][1]).toBe(
      "Brak pobranych danych. Raz na dobę pobiera publiczny plik, niczego nie wysyła.",
    );
  });
});

describe("Settings: privacy", () => {
  it("says what stays here and asks before anything is deleted", async () => {
    await open("Prywatność");
    expect(rows()).toEqual([
      [
        "Wszystko zostaje na tym komputerze",
        "Bez telemetrii. Skład bitwy jest zapisany anonimowo: bez nicków, ID i klanów.",
      ],
      ["Sprawdzanie aktualizacji", "Przy starcie pyta GitHuba o numer najnowszej wersji."],
      [
        "Usuń wszystkie dane",
        "Historia, sesje, cele, ustawienia i kopie zapasowe. Nie da się cofnąć.",
      ],
    ]);
    // What the app reads from the game files is said here as well.
    expect(panel()).toHaveTextContent(/trzymane tylko w pamięci/u);
    await press("Usuń dane");
    const dialog = screen.getByRole("dialog", { name: "Usuń wszystkie dane" });
    const confirm = within(dialog).getByRole("button", { name: "Usuń wszystkie dane" });
    expect(confirm).toBeDisabled();
    fireEvent.change(within(dialog).getByRole("textbox"), { target: { value: "USUŃ" } });
    fireEvent.click(confirm);
    await flush();
    expect(made("deleteAllData")).toHaveLength(1);
    expect(screen.getByText("Dane usunięte")).toBeInTheDocument();
  });

  it("turns the update check on", async () => {
    await open("Prywatność");
    fireEvent.click(screen.getByRole("checkbox", { name: "Sprawdzanie aktualizacji" }));
    await flush();
    expect(made("setUpdateConsent")).toEqual([[true]]);
  });
});

describe("Settings: about", () => {
  const clipboard = () => {
    const writeText = vi.fn((_text: string) => Promise.resolve());
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    return writeText;
  };

  it("names the version, copies the report and the address of the releases", async () => {
    const writeText = clipboard();
    await open("O aplikacji");
    expect(rows()).toEqual([
      [`Afterbattle ${APP_VERSION}`, "Nieoficjalne narzędzie, niezwiązane z Wargaming."],
      ["Strona wydań", "https://github.com/dataflorist02/afterbattle-beta/releases"],
    ]);
    await press("Skopiuj raport diagnostyczny");
    // Spec 36 A1, A2: the backend's report with what the window measured itself.
    expect(Object.keys(JSON.parse(writeText.mock.calls[0][0]))).toEqual(["database", "interface"]);
    expect(screen.getByText("Raport skopiowany")).toBeInTheDocument();
    await press("Skopiuj adres");
    expect(writeText.mock.calls[1][0]).toMatch(/\/releases$/u);
    expect(screen.getByText("Adres skopiowany")).toBeInTheDocument();
  });

  it("explains how it works, with the measurements as the last entry", async () => {
    await open("O aplikacji");
    expect(within(panel()).getByRole("heading", { name: "Jak to działa" })).toBeInTheDocument();
    const entries = within(panel())
      .getAllByRole("button")
      .filter((button) => button.hasAttribute("aria-expanded"));
    expect(entries.map((entry) => entry.textContent)).toEqual([
      "Które bitwy się liczą",
      "Twoja średnia",
      "WN8 i XVM",
      "Na tle graczy",
      "Przebieg bitwy",
      "Odznaki biegłości",
      "Temperatura (żar i chłód)",
      "Damast",
      "Prywatność i aktualizacje",
      "Diagnostyka",
    ]);
    const last = entries.at(-1)!;
    expect(last).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(last);
    expect(last).toHaveAttribute("aria-expanded", "true");
    expect(document.getElementById(last.getAttribute("aria-controls")!)).toHaveTextContent(
      "Ostatnie importy",
    );
  });

  it("reports a failed action once, in every group", async () => {
    answer("startImport", () => Promise.reject({ code: "database_error" }));
    await open("Dane");
    await press("Odczytaj wszystkie powtórki");
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    await tab("Ty");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

describe("Settings in English", () => {
  it("has the same groups and rows", async () => {
    await open(undefined, "en");
    const names = [];
    for (const group of ["Game", "You", "Data", "Privacy", "About"]) {
      await tab(group);
      names.push(rows().map(([name]) => name));
    }
    expect(names).toEqual([
      ["Game folder", "Saving battles"],
      ["Language", "End of a session"],
      ["Reading your history", "WN8 data", "Vehicle catalog"],
      ["Everything stays on this computer", "Update check", "Delete all data"],
      [`Afterbattle ${APP_VERSION}`, "Releases page"],
    ]);
  });
});
