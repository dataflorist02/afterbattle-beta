// The synthetic screens every script of this folder opens: Vite serves screens.html with the
// mocked IPC and synthetic data (no game graphics), the installed Edge or Chrome renders it
// headless. One list of screens, so a new screen is checked, reviewed and captured at once.
import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { chromium } from "playwright-core";

/** The names the player clicks, in English. */
const EN = {
  Sesja: "Session",
  Przegląd: "Overview",
  Czołgi: "Tanks",
  Czołg: "Tank",
  Cele: "Goals",
  Historia: "History",
  Bitwy: "Battles",
  "Rok 2026": "Year 2026",
  "Odznaka biegłości": "Mark of Excellence",
  Ustawienia: "Settings",
  Gra: "Game",
  Ty: "You",
  Dane: "Data",
  Prywatność: "Privacy",
  "O aplikacji": "About",
  "Więcej liczb": "More numbers",
  "Znajdź grę": "Find the game",
};
const said = (page, name) => (page.language === "en" ? (EN[name] ?? name) : name);
export const rail = (name) => (page) =>
  page.getByRole("button", { name: said(page, name), exact: true }).click();
/** A view of a screen whose title is its views (History, Settings). */
export const view = (name, tab) => async (page) => {
  await rail(name)(page);
  await page.getByRole("tab", { name: said(page, tab), exact: true }).click();
};
/** Screen name, its state and how to reach it from the start (Session). */
export const screens = [
  ["Sesja", "ready", null],
  // Without a running session the window opens on Overview.
  ["Sesja zakończona", "ended", rail("Sesja")],
  ["Przegląd", "ready", rail("Przegląd")],
  ["Przegląd po sesji", "ended", rail("Przegląd")],
  ["Czołgi", "ready", rail("Czołgi")],
  ["Czołgi, 5 bitew", "few", rail("Czołgi")],
  [
    "Czołgi: lista",
    "many",
    async (page) => {
      await rail("Czołgi")(page);
      await page.getByRole("combobox", { name: said(page, "Czołg") }).click();
    },
  ],
  // Spec 38, stage 6: the other view of the chart, also before the replays are read again.
  ...["ready", "few", "ready&unread=1"].map((state) => [
    `Czołgi: odznaka (${state})`,
    state,
    async (page) => {
      await rail("Czołgi")(page);
      await rail("Odznaka biegłości")(page);
    },
  ]),
  ["Cele", "ready", rail("Cele")],
  ["Historia: Sesje", "many", rail("Historia")],
  ["Historia: Bitwy", "many", view("Historia", "Bitwy")],
  // Spec 38, stage 7: the blade of a year, whole and in May.
  ...["ready", "few"].map((state) => [
    `Historia: rok (${state})`,
    state,
    view("Historia", "Rok 2026"),
  ]),
  [
    "Historia: lista czołgów",
    "many",
    async (page) => {
      await view("Historia", "Bitwy")(page);
      await page.getByRole("combobox", { name: said(page, "Czołg") }).click();
    },
  ],
  ...["Gra", "Ty", "Dane", "Prywatność", "O aplikacji"].map((tab) => [
    `Ustawienia: ${tab}`,
    "ready",
    view("Ustawienia", tab),
  ]),
  ["Bitwa", "ready", (page) => page.locator(".battle").first().click()],
  ["Bitwa bez Przebiegu", "few", (page) => page.locator(".battle").first().click()],
  ...["ready", "few"].map((state) => [
    `Bitwa: więcej liczb (${state})`,
    state,
    async (page) => {
      await page.locator(".battle").first().click();
      await rail("Więcej liczb")(page);
    },
  ]),
  ["Start", "firstrun", null],
  ["Start: znalezione foldery", "firstrun", rail("Znajdź grę")],
  ["Start: aktualizacje", "ask", null],
  // Spec 38, stage 3: the states stand in the same skeleton.
  ...["empty", "error", "loading", "noxvm"].flatMap((state) => [
    [`Sesja (${state})`, state, rail("Sesja")],
    [`Przegląd (${state})`, state, rail("Przegląd")],
    [`Cele (${state})`, state, rail("Cele")],
    [`Czołgi (${state})`, state, rail("Czołgi")],
    [`Historia: Sesje (${state})`, state, rail("Historia")],
    [`Historia: Bitwy (${state})`, state, view("Historia", "Bitwy")],
  ]),
];
/** Spec 38, 2C: Session with every number of battles it lays out in its own way. */
for (const battles of [0, 1, 2, 8, 12, 19, 30])
  for (const state of battles === 0 ? ["ready"] : ["ready", "ended"])
    screens.push([
      `Sesja${state === "ended" ? " zakończona" : ""}, ${battles} bitew`,
      `${state}&battles=${battles}`,
      rail("Sesja"),
    ]);

/** Serves the checkout and opens the browser; `close` ends both. */
export async function start(root, port) {
  const server = spawn(
    process.execPath,
    [resolve(root, "node_modules/vite/bin/vite.js"), "--port", String(port), "--strictPort"],
    { cwd: root, stdio: ["ignore", "pipe", "inherit"] },
  );
  await new Promise((ready) =>
    server.stdout.on("data", (chunk) => String(chunk).includes("Local") && ready()),
  );
  const browser = await chromium
    .launch({ channel: "msedge", headless: true })
    .catch(() => chromium.launch({ channel: "chrome", headless: true }));
  /** Opens a screen in its own page and hands it over once it stands. */
  const visit = async ([width, height, language = "pl"], [, state, open], look, options = {}) => {
    const page = await browser.newPage({ viewport: { width, height }, ...options });
    page.language = language;
    try {
      await page.addInitScript((lang) => {
        localStorage.setItem("afterbattle-language", lang);
        // A headless page is never in front, and patterns wait for that.
        document.hasFocus = () => true;
      }, language);
      await page.goto(`http://localhost:${port}/screens.html?state=${state}`);
      await page.locator(".rail").waitFor();
      await page.waitForTimeout(400);
      if (open) await open(page);
      await page.waitForTimeout(500);
      await look(page);
    } finally {
      await page.close();
    }
  };
  const close = async () => {
    await browser.close();
    server.kill();
  };
  return { browser, visit, close };
}

/** Pages open several at a time: each has its own, so they do not disturb one another. */
export async function runAll(jobs, workers = 10) {
  const next = jobs.values();
  const worker = async () => {
    for (const job of next) await job();
  };
  await Promise.all(Array.from({ length: workers }, worker));
}
