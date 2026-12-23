// Spec 31 §5, spec 38 stage 8: review of the synthetic screens in a real browser. For every screen
// and state of screens.mjs at 1240 × 800: text contrast against its real background (≥ 4.5:1,
// large text ≥ 3:1), a visible keyboard focus on everything Tab reaches, interactive elements Tab
// never reaches, Tab steps that jump back up the page, and motion that still runs with reduced
// motion. `node review.mjs [root] [text]` prints the findings as JSON.
import { resolve } from "node:path";
import { runAll, screens, start } from "./screens.mjs";

const root = resolve(process.argv[2] ?? resolve(import.meta.dirname, "../.."));
const only = process.argv[3] ?? "";
if (only && !screens.some(([name]) => name.includes(only))) {
  console.error(`żaden ekran nie ma w nazwie „${only}”`);
  process.exit(1);
}

/** Runs in the page: contrast of every visible text against the background behind it. */
function contrastFindings() {
  const parse = (value) => {
    const match = /rgba?\(([^)]+)\)/.exec(value);
    if (!match) return null;
    const [r, g, b, a = 1] = match[1]
      .split(/[,\s/]+/)
      .filter(Boolean)
      .map(Number);
    return { r, g, b, a };
  };
  const over = (top, bottom) => ({
    r: top.r * top.a + bottom.r * (1 - top.a),
    g: top.g * top.a + bottom.g * (1 - top.a),
    b: top.b * top.a + bottom.b * (1 - top.a),
    a: 1,
  });
  const luminance = ({ r, g, b }) => {
    const channel = (value) => {
      const c = value / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  };
  const ratio = (a, b) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  /** The colour behind an element: its own and its ancestors' backgrounds, composited. */
  const background = (element) => {
    const layers = [];
    for (let node = element; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (
        style.backgroundImage !== "none" &&
        node !== document.body &&
        node !== document.documentElement
      )
        return null; // gradients and pictures: not measured here
      const colour = parse(style.backgroundColor);
      if (colour && colour.a > 0) layers.push(colour);
      if (colour && colour.a === 1) break;
    }
    let result = { r: 10, g: 16, b: 28, a: 1 }; // --bg when nothing is opaque
    for (const layer of layers.reverse()) result = over(layer, result);
    return result;
  };
  const found = new Map();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent.trim()) continue;
    const element = node.parentElement;
    const rect = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    if (!rect.width || style.visibility === "hidden" || Number(style.opacity) === 0) continue;
    if (element.closest("[aria-hidden='true'], [inert]")) continue;
    const back = background(element);
    const fore = parse(style.color);
    if (!back || !fore) continue;
    const size = parseFloat(style.fontSize);
    const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
    const value = ratio(over(fore, back), back);
    const need = large ? 3 : 4.5;
    if (value >= need) continue;
    const name = `${element.tagName.toLowerCase()}.${[...element.classList].join(".")}`;
    const key = `${name} ${style.color}`;
    if (!found.has(key))
      found.set(key, {
        element: name,
        text: node.textContent.trim().slice(0, 40),
        color: style.color,
        ratio: Math.round(value * 100) / 100,
        need,
        disabled: element.closest(":disabled, [aria-disabled='true']") !== null,
      });
  }
  return [...found.values()];
}

/** Runs in the page: whether the focused element shows a ring (own outline/shadow or ::before). */
function focusVisible() {
  const element = document.activeElement;
  if (!element || element === document.body) return null;
  const style = getComputedStyle(element);
  const before = getComputedStyle(element, "::before");
  const after = getComputedStyle(element, "::after");
  const ring =
    (style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0) ||
    style.boxShadow !== "none" ||
    (before.content !== "none" &&
      Number(before.opacity) > 0 &&
      (before.boxShadow !== "none" ||
        before.outlineStyle !== "none" ||
        before.borderStyle !== "none")) ||
    (after.content !== "none" &&
      Number(after.opacity) > 0 &&
      (after.boxShadow !== "none" || after.outlineStyle !== "none"));
  const rect = element.getBoundingClientRect();
  const label = (
    element.getAttribute("aria-label") ||
    element.textContent ||
    element.getAttribute("href") ||
    ""
  )
    .trim()
    .slice(0, 40);
  return {
    element: `${element.tagName.toLowerCase()}.${[...element.classList].join(".")}`,
    label,
    ring,
    top: Math.round(rect.top + window.scrollY),
    left: Math.round(rect.left),
  };
}

const report = { contrast: [], focus: [], unreachable: [], order: [], motion: [] };
const LIMIT = 160;

async function review(name, page) {
  const running = await page.evaluate(() =>
    document
      .getAnimations()
      .filter((animation) => animation.playState === "running")
      .map((animation) => animation.effect?.target?.className ?? ""),
  );
  for (const element of running) report.motion.push({ where: name, element });
  // The review looks at end states: no transitions in the way of the measurements.
  await page.addStyleTag({
    content: "*, *::before, *::after { transition: none !important; animation: none !important; }",
  });
  for (const item of await page.evaluate(contrastFindings))
    report.contrast.push({ where: name, ...item });
  await page.evaluate(() => {
    document.activeElement?.blur();
    window.scrollTo(0, 0);
  });
  const seen = [];
  for (let step = 0; step < LIMIT; step++) {
    await page.keyboard.press("Tab");
    const focus = await page.evaluate(focusVisible);
    if (!focus) continue;
    const key = `${focus.element}|${focus.label}|${focus.top}|${focus.left}`;
    if (seen.some((item) => item.key === key)) break;
    seen.push({ key, ...focus });
  }
  for (const item of seen)
    if (!item.ring) report.focus.push({ where: name, element: item.element, label: item.label });
  // Inside the main area, a step that goes back up by more than a row is a finding.
  for (let index = 1; index < seen.length; index++) {
    const [previous, next] = [seen[index - 1], seen[index]];
    if (next.left > 110 && previous.left > 110 && next.top < previous.top - 60)
      report.order.push({
        where: name,
        from: previous.label,
        to: next.label,
        up: previous.top - next.top,
      });
  }
  const reachable = new Set(seen.map((item) => `${item.element}|${item.label}`));
  const all = await page.evaluate(() =>
    [...document.querySelectorAll("a[href], button, input, select, textarea, [tabindex]")]
      .filter((element) => {
        if (element.disabled || element.tabIndex < 0) return false;
        if (element.closest("[inert], [aria-hidden='true']")) return false;
        const rect = element.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      })
      .map((element) => ({
        element: `${element.tagName.toLowerCase()}.${[...element.classList].join(".")}`,
        label: (
          element.getAttribute("aria-label") ||
          element.textContent ||
          element.getAttribute("href") ||
          ""
        )
          .trim()
          .slice(0, 40),
      })),
  );
  if (seen.length < LIMIT)
    for (const item of all)
      if (!reachable.has(`${item.element}|${item.label}`))
        report.unreachable.push({ where: name, ...item });
}

const { visit, close } = await start(root, 5195);
try {
  await runAll(
    screens
      .filter(([name]) => name.includes(only))
      .map(
        (screen) => () =>
          visit([1240, 800], screen, (page) => review(screen[0], page), {
            reducedMotion: "reduce",
          }),
      ),
  );
} finally {
  await close();
}
console.log(JSON.stringify(report, null, 1));
