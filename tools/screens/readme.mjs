// The two pictures at the top of the README (spec 35 P6), outside Tauri like capture.mjs: Vite
// serves screens.html with the mocked IPC and synthetic data, the installed Edge or Chrome
// renders it headless. 1) Session of an ended session with its Damast plate; 2) the Damast card PNG exactly as "Zapisz kartę" makes it (the bytes the
// window hands to the backend's save dialog, caught in the mocked IPC). No game graphics.
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright-core";

const root = resolve(import.meta.dirname, "../..");
const out = resolve(root, "docs/status/screens");
const port = 5198;
mkdirSync(out, { recursive: true });

const server = spawn(
  process.execPath,
  [resolve(root, "node_modules/vite/bin/vite.js"), "--port", String(port), "--strictPort"],
  { cwd: root, stdio: ["ignore", "pipe", "inherit"] },
);
await new Promise((ready) => server.stdout.on("data", (chunk) => String(chunk).includes("Local") && ready()));

const browser = await chromium
  .launch({ channel: "msedge", headless: true })
  .catch(() => chromium.launch({ channel: "chrome", headless: true }));
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1560 } });
  page.on("console", (message) => message.type() === "error" && console.log("page:", message.text()));
  page.on("pageerror", (error) => console.log("page error:", error.message));
  await page.addInitScript(() => {
    localStorage.setItem("afterbattle-language", "pl");
    // A headless page is never "in front"; the plates wait for that (nothing is drawn while the
    // game is in front), so the capture says it is.
    document.hasFocus = () => true;
    // Catch the card's bytes on their way to the save dialog: the mocked IPC installs itself
    // with an assignment, which this setter wraps.
    let internals;
    Object.defineProperty(window, "__TAURI_INTERNALS__", {
      configurable: true,
      get: () => internals,
      set: (value) => {
        const invoke = value.invoke;
        internals = {
          ...value,
          invoke: async (command, args, options) => {
            // The PNG goes as the raw body of the call (api.exportDamastCard).
            if (command === "export_damast_card") {
              window.__card = Array.from(args);
              return true;
            }
            return invoke(command, args, options);
          },
        };
      },
    });
  });
  // The finished plate at once (reduced motion skips the 4 s forge).
  await page.emulateMedia({ reducedMotion: "reduce" });
  // The last session has ended: Session shows its Damast plate.
  await page.goto(`http://localhost:${port}/screens.html?state=ended`);
  // Without a running session the window opens on Overview.
  await page.getByRole("button", { name: "Sesja", exact: true }).click();
  await page.locator(".damast-card .damast-plate[data-state='ready']").waitFor({ timeout: 20_000 });
  await page.waitForTimeout(600);
  await page.screenshot({ path: resolve(out, "readme-session-damast.png") });
  await page.getByRole("button", { name: "Zapisz kartę" }).click();
  await page.waitForFunction(() => Array.isArray(window.__card) && window.__card.length > 0, null, {
    timeout: 20_000,
  });
  const card = await page.evaluate(() => window.__card);
  writeFileSync(resolve(out, "readme-damast-card.png"), Buffer.from(card));
  console.log(`card: ${card.length} bytes`);
  await page.close();
} finally {
  await browser.close();
  server.kill();
}
