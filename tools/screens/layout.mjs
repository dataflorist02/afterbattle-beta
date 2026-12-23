// Spec 37: layout checks in a real browser. jsdom counts no layout, so a time under an arrow, a
// head beside its column or a page wider than the window pass every unit test. Vite serves
// screens.html with the mocked IPC and synthetic data (screens.mjs); the installed Edge or
// Chrome opens every screen in five window sizes, the smallest one also in English. `node layout.mjs` ends with code 1 and a list
// of findings when:
//   - the page is wider than the window;
//   - text in a table row runs under the row's arrow;
//   - the edge of a column's head is more than 1 px from the edge of its cells;
//   - a closed "Jak to działa" entry (.how-body) has any height;
//   - a navigation icon is not a circle;
//   - a head of the rows of History is beside its column, or a row is not 44 px;
//   - something in the column of a screen leaves it, or two actions are filled;
//   - the slider of a battle is not under the line of its moment, or the past ends beside it;
//   - a number of a battle is cut off, or Session with 8 battles is higher than spec 38 allows.
// `node layout.mjs <root> <text>` opens only the screens whose name has the text.
import { resolve } from "node:path";
import { rail, runAll, screens, start } from "./screens.mjs";

const root = resolve(process.argv[2] ?? resolve(import.meta.dirname, "../.."));
const port = 5197;
const only = process.argv[3] ?? "";
if (only && !screens.some(([name]) => name.includes(only))) {
  console.error(`żaden ekran nie ma w nazwie „${only}”`);
  process.exit(1);
}
const sizes = [
  [960, 640],
  [960, 640, "en"],
  [1240, 800],
  [1440, 1000],
  [1920, 1080],
  [2560, 1440],
];
/**
 * Spec 38, 2A: how much of the page a player has to scroll. Eight battles fit a 1440 × 1000
 * window whole and need at most a quarter more at 1240 × 800.
 */
const heights = [
  [1440, 1000, 1.0],
  [1240, 800, 1.25],
];

/** Runs in the page: every finding as one line of text. */
function findings() {
  const found = [];
  const doc = document.documentElement;
  if (doc.scrollWidth > doc.clientWidth)
    found.push(`strona szersza niż okno: ${doc.scrollWidth} px przy ${doc.clientWidth} px`);

  const shown = (element) => element.getClientRects().length > 0;
  /** The right edge of the text inside an element (not of its box). */
  const textRight = (element) => {
    let right = -Infinity;
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      if (!walker.currentNode.textContent.trim()) continue;
      const parent = walker.currentNode.parentElement;
      if (parent.closest(".visually-hidden")) continue;
      const range = document.createRange();
      range.selectNodeContents(walker.currentNode);
      const clip = parent.getBoundingClientRect();
      for (const rect of range.getClientRects())
        right = Math.max(right, Math.min(rect.right, Math.max(clip.right, rect.left)));
    }
    return right;
  };

  const over = new Map();
  for (const row of document.querySelectorAll(".table-row")) {
    const arrow = row.querySelector(".open-hint");
    if (!arrow || !shown(arrow)) continue;
    const edge = arrow.getBoundingClientRect().left;
    for (const cell of row.children) {
      if (cell === arrow || !shown(cell)) continue;
      const by = textRight(cell) - edge;
      if (by > 0.5) over.set("row", Math.max(over.get("row") ?? 0, by));
    }
  }
  for (const by of over.values()) found.push(`tekst wiersza pod strzałką: ${by.toFixed(1)} px`);

  for (const table of document.querySelectorAll(".table")) {
    const head = table.querySelector(".table-head");
    const row = table.querySelector(".table-row");
    if (!head || !row) continue;
    const cells = [...row.children].filter(
      (cell) => !cell.classList.contains("open-hint") && shown(cell),
    );
    const names = [...head.children].filter(shown);
    names.forEach((name, index) => {
      const a = name.getBoundingClientRect();
      const b = cells[index]?.getBoundingClientRect();
      if (!b) return found.push(`kolumna „${name.textContent}” bez komórki`);
      const off = Math.max(Math.abs(a.left - b.left), Math.abs(a.right - b.right));
      if (off > 1) found.push(`nagłówek „${name.textContent}” obok kolumny: ${off.toFixed(1)} px`);
    });
  }

  for (const body of document.querySelectorAll('.how-body[data-open="false"]')) {
    const height = body.getBoundingClientRect().height;
    if (height > 0) {
      found.push(`zwinięte hasło „Jak to działa” ma ${height.toFixed(1)} px (${body.id})`);
      break;
    }
  }

  // The rows of History have a head of their own: each name stands on the edge of its column.
  const listHead = document.querySelector(".hrow-head");
  const listRow = document.querySelector(".hrow");
  if (listHead && listRow && shown(listHead) && shown(listRow)) {
    const cells = [...listRow.children].filter(shown);
    [...listHead.children].filter(shown).forEach((name, index) => {
      const a = name.getBoundingClientRect();
      const b = cells[index]?.getBoundingClientRect();
      if (!b) return found.push(`kolumna „${name.textContent}” bez komórki`);
      const off = Math.min(Math.abs(a.left - b.left), Math.abs(a.right - b.right));
      if (off > 1) found.push(`nagłówek „${name.textContent}” obok kolumny: ${off.toFixed(1)} px`);
    });
    const height = listRow.getBoundingClientRect().height;
    if (Math.abs(height - 44) > 1) found.push(`wiersz Historii ma ${height.toFixed(1)} px`);
  }

  // Spec 38, stage 3: nothing in the column of a screen leaves it, and one action is filled.
  const column = document.querySelector(".layout");
  if (column) {
    const box = column.getBoundingClientRect();
    for (const element of column.querySelectorAll(
      ".big, .title, .act, .cta, .switch, .setting-path",
    )) {
      if (!shown(element) || element.closest(".battles, .thermo")) continue;
      const { left, right } = element.getBoundingClientRect();
      if (left < box.left - 1 || right > box.right + 1) {
        found.push(`„${element.textContent.slice(0, 30)}” wychodzi poza kolumnę ekranu`);
        break;
      }
    }
    const filled = [...column.querySelectorAll(".cta")].filter(shown).length;
    if (filled > 1) found.push(`${filled} wypełnione przyciski na ekranie`);
  }

  // The foot of a screen stands at the bottom of the window, also in a very tall one, unless
  // something was opened under it ("Więcej liczb" of a battle).
  const foot = [...document.querySelectorAll(".page .foot")].filter(shown).at(-1);
  if (foot && !foot.nextElementSibling) {
    const page = foot.closest(".page");
    const bottom =
      page.getBoundingClientRect().bottom - parseFloat(getComputedStyle(page).paddingBottom);
    const free = bottom - foot.getBoundingClientRect().bottom;
    if (free > 2) found.push(`stopka ekranu ${free.toFixed(0)} px nad dolną krawędzią`);
  }

  for (const number of document.querySelectorAll(".battle > .big"))
    if (shown(number) && number.scrollWidth > number.parentElement.clientWidth + 1) {
      found.push(`ucięta liczba „${number.textContent}”`);
      break;
    }

  for (const icon of document.querySelectorAll(".rail-icon")) {
    const { width, height } = icon.getBoundingClientRect();
    if (Math.abs(width - height) > 0.5 || getComputedStyle(icon).borderRadius !== "50%") {
      found.push(`ikona menu nie jest kołem: ${width.toFixed(1)} × ${height.toFixed(1)} px`);
      break;
    }
  }
  return found;
}

const { visit, close } = await start(root, port);
let failures = 0;
const report = (line) => {
  failures += 1;
  console.log(line);
};
const jobs = sizes.flatMap((size) =>
  screens
    .filter(([name]) => name.includes(only))
    .map(
      (screen) => () =>
        visit(size, screen, async (page) => {
          for (const line of await page.evaluate(findings))
            report(`${size.join("×")} ${screen[0]}: ${line}`);
        }),
    ),
);
for (const [width, height, most] of only ? [] : heights)
  for (const state of ["ready", "ended"])
    jobs.push(() =>
      visit([width, height], ["Sesja", `${state}&battles=8`, rail("Sesja")], async (page) => {
        const ratio = await page.evaluate(
          () => document.documentElement.scrollHeight / window.innerHeight,
        );
        if (ratio > most + 0.005)
          report(`${width}×${height} Sesja (${state}), 8 bitew: ${ratio.toFixed(2)} okna`);
      }),
    );
/** Spec 38, 4B: the middle of the slider's thumb (16 px) stands under the line of the moment. */
for (const size of [
  [960, 640],
  [1240, 800],
  [1440, 1000],
  [1920, 1080],
])
  if (!only || "Bitwa".includes(only))
    jobs.push(() =>
      visit(
        size,
        ["Bitwa", "ready", (page) => page.locator(".battle").first().click()],
        async (page) => {
          const off = await page.evaluate(() => {
            const slider = document.querySelector(".timeline-slider");
            const cursor = document.querySelector(".timeline-cursor");
            const past = document.querySelector(".timeline-past");
            const wrong = [];
            for (const second of [0, 1, 100, 215, 429]) {
              slider.value = String(second);
              slider.dispatchEvent(new Event("input", { bubbles: true }));
              const track = slider.getBoundingClientRect();
              const thumb = track.left + 8 + ((track.width - 16) * second) / Number(slider.max);
              const line = cursor.getBoundingClientRect().left;
              const edge = past.getBoundingClientRect().right;
              if (Math.abs(thumb - line) > 0.5 || Math.abs(edge - line) > 0.5)
                wrong.push(
                  `${second} s: uchwyt ${thumb.toFixed(1)}, kreska ${line.toFixed(1)}, przeszłość do ${edge.toFixed(1)}`,
                );
            }
            return wrong;
          });
          for (const line of off) report(`${size[0]}×${size[1]} Bitwa, ${line}`);
        },
      ),
    );
try {
  await runAll(jobs);
} finally {
  await close();
}
console.log(failures === 0 ? "układ: bez uwag" : `układ: ${failures} uwag`);
process.exitCode = failures === 0 ? 0 : 1;
