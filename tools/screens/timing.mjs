// Spec 38, stage 8: how long the window works for the first look at a screen, in a real browser on
// the synthetic screens (state `many`: long lists, as with 2 000 battles; the database's own part
// is measured by `first_display.rs`). `node timing.mjs [root]`: the root of a checkout, so the same
// script measures an older version. For every screen, the median of nine fresh pages, in ms: from
// the click to the picture after the last element came (reduced motion: no counting numbers; without
// the patterns of plates, drawn in the background), and the longest time the window could not answer.
import { resolve } from "node:path";
import { start } from "./screens.mjs";

const root = resolve(process.argv[2] ?? resolve(import.meta.dirname, "../.."));
const ROUNDS = 9;
const names = ["Przegląd", "Czołgi", "Cele", "Historia", "Sesja"];

/** Runs in the page: clicks a button of the rail and waits until nothing new comes for 700 ms. */
function look(name) {
  return new Promise((done) => {
    let last = 0;
    let longest = 0;
    let quiet;
    const button = [...document.querySelectorAll(".rail button, .rail a")].find(
      (item) => (item.getAttribute("aria-label") ?? item.textContent).trim() === name,
    );
    const begun = performance.now();
    const tasks = new PerformanceObserver((list) => {
      for (const task of list.getEntries()) longest = Math.max(longest, task.duration);
    });
    tasks.observe({ type: "longtask" });
    const finish = () => {
      seen.disconnect();
      tasks.disconnect();
      done({ time: last - begun, longest });
    };
    const mark = () => {
      requestAnimationFrame(() =>
        setTimeout(() => {
          last = performance.now();
        }),
      );
      clearTimeout(quiet);
      quiet = setTimeout(finish, 700);
    };
    // A pattern of a plate comes from a worker, one after another, and from the disk ever after.
    const pattern = (change) =>
      change.target instanceof Element && change.target.closest(".damast-tile");
    const seen = new MutationObserver((changes) => {
      if (!changes.every(pattern)) mark();
    });
    seen.observe(document.body, { childList: true, subtree: true });
    button.click();
    mark();
  });
}

const median = (values) => values.sort((a, b) => a - b)[Math.floor(values.length / 2)];
const { visit, close } = await start(root, 5198);
const results = new Map(names.map((name) => [name, []]));
try {
  // One page at a time: pages side by side would measure each other. The first round only warms
  // the server up.
  for (let round = 0; round <= ROUNDS; round++)
    for (const name of names)
      await visit(
        [1440, 1000],
        [name, "many", name === "Sesja" ? (page) => page.evaluate(look, "Cele") : null],
        async (page) => {
          const result = await page.evaluate(look, name);
          if (round > 0) results.get(name).push(result);
        },
        { reducedMotion: "reduce" },
      );
} finally {
  await close();
}
console.log(`| Ekran (${root}) | pierwszy widok | najdłuższa przerwa |\n|---|---|---|`);
for (const [name, rounds] of results)
  console.log(
    `| ${name} | ${median(rounds.map((item) => item.time)).toFixed(0)} ms | ${median(rounds.map((item) => item.longest)).toFixed(0)} ms |`,
  );
