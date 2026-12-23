// The pictures of the README, outside Tauri: the synthetic screens in Polish, and the Damast card
// exactly as "Zapisz kartę" makes it (the bytes the window hands to the backend's save dialog,
// caught in the mocked IPC). No game graphics. `node readme.mjs` writes docs/status/screens/readme-*.
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { runAll, screens, start } from "./screens.mjs";

const root = resolve(import.meta.dirname, "../..");
const out = resolve(root, "docs/status/screens");
mkdirSync(out, { recursive: true });
const pictures = [
  ["session", "Sesja"],
  ["overview", "Przegląd"],
  ["battle", "Bitwa"],
  ["marks", "Czołgi: odznaka (ready)"],
  ["year", "Historia: rok (ready)"],
];
const screen = (name) => screens.find(([other]) => other === name);

/** Keeps the bytes of the card: the mocked IPC takes the call as if the player had cancelled. */
async function saveCard(page) {
  await page.evaluate(() => {
    const { invoke } = window.__TAURI_INTERNALS__;
    window.__TAURI_INTERNALS__.invoke = async (command, args, options) => {
      if (command !== "export_damast_card") return invoke(command, args, options);
      window.savedCard = Array.from(args);
      return true;
    };
  });
  await page.getByRole("button", { name: "Zapisz kartę", exact: true }).click();
  await page.waitForFunction(() => window.savedCard?.length > 0, null, { timeout: 20_000 });
  const card = await page.evaluate(() => window.savedCard);
  writeFileSync(resolve(out, "readme-damast-card.png"), Buffer.from(card));
}

const { visit, close } = await start(root, 5198);
// The finished picture at once: no forging, no counting numbers.
const still = { reducedMotion: "reduce" };
try {
  await runAll([
    ...pictures.map(
      ([file, name]) =>
        () =>
          visit(
            [1440, 1080],
            screen(name),
            async (page) => {
              await page.waitForTimeout(3_000);
              await page.screenshot({ path: resolve(out, `readme-${file}.png`) });
            },
            still,
          ),
    ),
    () =>
      visit(
        [1440, 1080],
        screen("Sesja zakończona"),
        async (page) => {
          await page.waitForTimeout(3_000);
          await saveCard(page);
        },
        still,
      ),
  ]);
} finally {
  await close();
}
