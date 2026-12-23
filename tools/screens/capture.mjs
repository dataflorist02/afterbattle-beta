// Pictures of every screen in every state (spec 25 §8, spec 38), outside Tauri: synthetic data and
// the mocked IPC (screens.mjs), no game graphics. `node capture.mjs <out> [text] [WxH[xen] ...]`
// writes `<out>/<screen>-<size>.png` for the screens whose name has the text; without sizes it
// takes the five of the spec. SCREENS_ROOT is the checkout to capture (default: this one).
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { runAll, screens, start } from "./screens.mjs";

const [folder, only = "", ...given] = process.argv.slice(2);
if (only && !screens.some(([name]) => name.includes(only))) {
  console.error(`żaden ekran nie ma w nazwie „${only}”`);
  process.exit(1);
}
if (!folder) throw new Error("usage: node capture.mjs <out> [text] [WxH[xen] ...]");
const root = resolve(process.env.SCREENS_ROOT ?? resolve(import.meta.dirname, "../.."));
const out = resolve(folder);
mkdirSync(out, { recursive: true });
const sizes = (
  given.length > 0 ? given : ["960x640", "1240x800", "1440x1000", "1920x1080", "2560x1440"]
).map((size) => {
  const [width, height, language] = size.split("x");
  return [Number(width), Number(height), language];
});
/** "Czołgi: odznaka (few)" → "czolgi-odznaka-few". */
const fileName = (name) =>
  name
    .toLowerCase()
    .replaceAll("ł", "l")
    .normalize("NFD")
    .replace(/[^a-z0-9]+/g, (between) => (/^[\u0300-\u036f]+$/.test(between) ? "" : "-"))
    .replace(/^-|-$/g, "");

const { visit, close } = await start(root, 5199);
try {
  await runAll(
    sizes.flatMap((size) =>
      screens
        .filter(([name]) => name.includes(only))
        .map(
          (screen) => () =>
            visit(size, screen, async (page) => {
              // The pattern of a plate or a blade is drawn after the screen stands.
              await page.waitForTimeout(1500);
              const [width, , language = "pl"] = size;
              await page.screenshot({
                path: resolve(out, `${fileName(screen[0])}-${width}-${language}.png`),
                fullPage: true,
              });
            }),
        ),
    ),
    8,
  );
} finally {
  await close();
}
console.log(`zrzuty: ${out}`);
