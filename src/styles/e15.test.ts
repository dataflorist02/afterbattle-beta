import { readFileSync, readdirSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { channelDistance, contrastRatio, over, parseColor } from "../test/color";

/**
 * Spec 35 §2 (E15, 20 details of the UI): rules that must hold in the style sheets. The sheets
 * are read as text; a rule is a selector list and its declarations, at-rules unwrapped.
 */
const base = readFileSync("src/styles/base.css", "utf8");
const tokens = readFileSync("src/styles/tokens.css", "utf8");

type Rule = { selectors: string[]; body: string; media: string };

function rules(css: string): Rule[] {
  const found: Rule[] = [];
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const walk = (chunk: string, media: string) => {
    let at = 0;
    while (at < chunk.length) {
      const open = chunk.indexOf("{", at);
      if (open < 0) break;
      const head = chunk.slice(at, open).trim();
      let depth = 1;
      let close = open + 1;
      while (close < chunk.length && depth > 0) {
        if (chunk[close] === "{") depth += 1;
        else if (chunk[close] === "}") depth -= 1;
        close += 1;
      }
      const inner = chunk.slice(open + 1, close - 1);
      if (head.startsWith("@media") || head.startsWith("@supports")) walk(inner, head);
      else if (!head.startsWith("@"))
        found.push({
          selectors: head.split(",").map((selector) => selector.trim().replace(/\s+/g, " ")),
          body: inner,
          media,
        });
      at = close;
    }
  };
  walk(text, "");
  return found;
}

const all = [...rules(tokens), ...rules(base)];

/** Every declaration of `property` in rules that list exactly `selector` (outside @media). */
function valuesFor(selector: string, property: string): string[] {
  return all
    .filter((rule) => rule.media === "" && rule.selectors.includes(selector))
    .flatMap((rule) =>
      [...rule.body.matchAll(new RegExp(`(?:^|;|\\s)${property}\\s*:\\s*([^;]+)`, "g"))].map(
        (match) => match[1].trim(),
      ),
    );
}

describe("D3: tabular digits (spec 35 §2)", () => {
  it("sets tabular-nums on every number, on tables and on lists of numbers", () => {
    for (const selector of [
      ".num",
      ".table",
      ".hrow-list",
      ".battle-strip",
      ".damast-strip",
      ".damast-tiles",
      ".overview-list",
      ".overview-cells",
      ".map-grid",
      ".ref-legend",
    ])
      expect(valuesFor(selector, "font-variant-numeric"), selector).toContain("tabular-nums");
  });
});

describe("D4: no layout shift (spec 35 §2)", () => {
  it("reserves the box of the Damast plate, the charts and the tank dots before their data", () => {
    expect(valuesFor(".damast-plate", "aspect-ratio")).toContain("940 / 440");
    // The damage chart's plot has the proportion of its drawing (640 × 200) from the first frame.
    expect(valuesFor(".chart-plot", "aspect-ratio")).toContain("640 / 200");
    expect(valuesFor(".overview-spark", "height")).toContain("36px");
    expect(valuesFor(".tank-dot-slot", "width")).toContain("8px");
    expect(valuesFor(".tank-dot-slot", "height")).toContain("8px");
  });

  it("lays map pictures over a box that does not depend on them", () => {
    expect(valuesFor(".map-backdrop-picture", "position")).toContain("absolute");
    expect(valuesFor(".map-backdrop-picture", "inset")).toContain("0");
  });
});

/** The value of a custom property in tokens.css. */
function token(name: string): string {
  const match = new RegExp(`--${name}:\\s*([^;]+);`).exec(tokens);
  if (!match) throw new Error(`missing token --${name}`);
  return match[1].trim();
}

describe("D11: OKLCH (spec 35 §2)", () => {
  // The colors before E15: the same colors, only written in OKLCH (at most 1 of 255 apart).
  const before: [string, string][] = [
    ["ember-core", "#ffb774"],
    ["ember-glow", "rgba(255, 150, 70, 0.45)"],
    ["ember-lo", "#e0661f"],
    ["ember-deep", "#9a3a1a"],
    ["ember-white", "#ffebd0"],
    ["steel", "#3a4558"],
    ["down", "#6e8fc6"],
  ];

  it("writes the ember, steel and frost tokens in oklch() with their former colors", () => {
    // Frost stays the falling color (spec 33 §2): --frost is var(--down), --down is in OKLCH.
    expect(token("frost")).toBe("var(--down)");
    for (const [name, color] of before) {
      expect(token(name), name).toMatch(/^oklch\(/);
      expect(channelDistance(parseColor(token(name)), parseColor(color)), name).toBeLessThanOrEqual(
        1,
      );
    }
  });

  it("mixes the temperature scale in oklch", () => {
    for (const selector of ['[data-temp="warmer"]', '[data-temp="cooler"]'])
      expect(valuesFor(selector, "--temp-color").join(" "), selector).toMatch(
        /color-mix\(\s*in oklch,/,
      );
    const track = valuesFor(".ember-track > div", "background").join(" ");
    expect(track).toMatch(/linear-gradient\(\s*in oklch 90deg,/);
    expect(track).toMatch(/color-mix\(\s*in oklch,/);
    expect(base).not.toMatch(
      /color-mix\(\s*in srgb,\s*var\(--(ember-hot|frost)\)[^)]*var\(--steel/,
    );
  });
});

describe("D12: no widows (spec 35 §2)", () => {
  it("wraps summaries and tips with text-wrap: pretty", () => {
    for (const selector of [
      ".recap",
      ".chart-tip",
      ".damast-info-panel",
      ".how-body",
      ".weekly-rows",
    ])
      expect(valuesFor(selector, "text-wrap"), selector).toContain("pretty");
  });
});

describe("D16: affordance (spec 35 §2)", () => {
  it("lifts a clickable card on hover, lightens it and shows a pointer", () => {
    expect(valuesFor(".clickable", "cursor")).toContain("pointer");
    expect(valuesFor(".clickable:hover", "transform").join(" ")).toMatch(/translateY\(-\d+px\)/);
    expect(valuesFor(".clickable:hover", "background-color")).toContain("var(--card-bg-hover)");
  });

  it("gives no hover to plain cards", () => {
    const hovers = all.filter((rule) =>
      rule.selectors.some((selector) => /^\.card(\.[\w-]+)*:hover/.test(selector)),
    );
    expect(hovers).toEqual([]);
  });
});

describe("D10: animation from the source (spec 35 §2)", () => {
  it("grows popups from the point they open at", () => {
    for (const selector of [".chart-tip", ".damast-info-panel", ".combobox-list"])
      expect(valuesFor(selector, "transform-origin"), selector).toContain(
        "var(--popup-origin, 50% 0)",
      );
    const from = /@keyframes popup-in\s*\{\s*from\s*\{([^}]*)\}/.exec(base)?.[1] ?? "";
    expect(from).toMatch(/opacity:\s*0/);
    expect(from).toMatch(/transform:\s*scale\(0\.9\d\)/);
  });
});

describe("D15: line length (spec 35 §2)", () => {
  it("keeps running text at 65 characters a line at most", () => {
    for (const selector of [
      ".recap-first",
      ".recap-list",
      ".recap-note",
      ".how-body p",
      ".state p",
      "p.muted",
      ".damast-guide",
    ])
      expect(valuesFor(selector, "max-width"), selector).toContain("65ch");
  });
});

describe("D1 and D5: kerning, no tracking, no capitals (spec 35 §2, author's decision 25.11)", () => {
  const sources = (root: string): string[] =>
    readdirSync(root).flatMap((name) => {
      const path = `${root}/${name}`;
      if (statSync(path).isDirectory()) return sources(path);
      return /\.(css|tsx?)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
    });

  it("kerns the whole app", () => {
    expect(valuesFor("body", "font-kerning")).toContain("normal");
  });

  it("has no negative letter-spacing anywhere, also not on large numbers", () => {
    for (const path of sources("src")) {
      const text = readFileSync(path, "utf8");
      expect(text, path).not.toMatch(/letter-?spacing\s*[:=]\s*["'`]?\s*-/i);
    }
  });

  it("spaces no text out in the style sheets; the card's logotype is the one exception", () => {
    // Author, 25.11: no tracking on labels, numbers or titles. The only spaced-out capitals are
    // the logotype "AFTERBATTLE" drawn on the card (features/damast/card.ts, canvas), a logo.
    for (const sheet of [base, tokens]) expect(sheet).not.toMatch(/letter-spacing\s*:/i);
    const spaced = sources("src").filter((path) =>
      /letterSpacing\s*=\s*["'`](?!0(px)?["'`])/.test(readFileSync(path, "utf8")),
    );
    expect(spaced).toEqual(["src/features/damast/card.ts"]);
  });

  it("writes no label or subtitle in capitals", () => {
    for (const path of sources("src")) {
      const text = readFileSync(path, "utf8");
      expect(text, path).not.toMatch(/text-transform:\s*uppercase|small-caps|textTransform/);
    }
    // Words in capitals in the texts are only abbreviations and the word typed to delete data.
    const ui = readFileSync("src/i18n/ui.ts", "utf8");
    const capitals = new Set(
      [...ui.matchAll(/"([^"]*)"/g)].flatMap(([, text]) =>
        [...text.matchAll(/(?<![\p{L}\d])[\p{Lu}]{2,}\d*(?![\p{L}\d])/gu)].map((match) => match[0]),
      ),
    );
    const allowed = new Set(["WN8", "XVM", "XP", "HP", "ID", "PNG", "USUŃ", "DELETE"]);
    // Roman tiers ("VI") are numbers, not words.
    const words = [...capitals].filter((word) => !allowed.has(word) && !/^[IVX]+$/.test(word));
    expect(words).toEqual([]);
  });
});

describe("D2 and P17: optical centre (spec 35 §2)", () => {
  it("trims the text in pills and circles to its capitals, so it sits in the optical middle", () => {
    // Spec 36 B7: the word "Otwórz" of the open hint is gone, and its rule with it.
    for (const selector of [".button", ".segment", ".welcome-dot"])
      expect(valuesFor(selector, "text-box"), selector).toContain("trim-both cap alphabetic");
  });

  it("draws icons in circles on one 20 px grid, centred on its middle", () => {
    const icon = readFileSync("src/components/Icon.tsx", "utf8");
    // The circle of help and info is centred at (10, 10) with radius 8.
    expect(icon.match(/<circle cx=\{10\} cy=\{10\} r=\{8\} \/>/g)).toHaveLength(2);
  });
});

describe("D9: line heights as tokens (spec 35 §2)", () => {
  it("has three line heights: running text 1.5–1.6, labels 1.2, numbers 0.9–1.0", () => {
    const text = Number(token("leading-text"));
    const label = Number(token("leading-label"));
    const number = Number(token("leading-number"));
    expect(text).toBeGreaterThanOrEqual(1.5);
    expect(text).toBeLessThanOrEqual(1.6);
    expect(label).toBe(1.2);
    expect(number).toBeGreaterThanOrEqual(0.9);
    expect(number).toBeLessThanOrEqual(1);
  });

  it("sets every line height in the sheets through one of them", () => {
    const values = [...base.matchAll(/line-height:\s*([^;]+);/g)].map((match) => match[1].trim());
    expect(values.length).toBeGreaterThan(20);
    for (const value of values) expect(value).toMatch(/^var\(--leading-(text|label|number)\)$/);
    expect(valuesFor("body", "line-height")).toEqual(["var(--leading-text)"]);
    expect(valuesFor(".recap-first", "line-height")).toEqual(["var(--leading-text)"]);
    expect(valuesFor(".hero-value", "line-height")).toEqual(["var(--leading-number)"]);
    expect(valuesFor(".overview-best-label", "line-height")).toEqual(["var(--leading-label)"]);
  });
});

describe("D7: labels at large numbers (spec 35 §2)", () => {
  const px = (value: string) =>
    Number(
      (/^var\(--([\w-]+)\)$/.exec(value)?.[1]
        ? token(/^var\(--([\w-]+)\)$/.exec(value)![1])
        : value
      ).replace("px", ""),
    );

  it("writes every label next to a large number at 13 px or more", () => {
    for (const selector of [
      ".figure-label",
      ".stat-suffix",
      ".damast-headline-label",
      ".damast-figure-label",
      ".map-tile-unit",
      ".overview-best-label",
      ".tile-result",
      ".moment-label",
      ".ref-percentile-unit",
    ]) {
      const sizes = valuesFor(selector, "font-size");
      expect(sizes.length, selector).toBeGreaterThan(0);
      for (const size of sizes) expect(px(size), selector).toBeGreaterThanOrEqual(13);
    }
  });

  it("puts the labels of a row of figures on one baseline", () => {
    for (const selector of [
      ".flare-figures",
      ".damast-numbers",
      ".damast-figures",
      ".tank-figures",
    ])
      expect(valuesFor(selector, "align-items"), selector).toEqual(["last baseline"]);
  });
});

describe("the caption of a History plate (author, 25.11)", () => {
  it("never breaks the temperature or WN8 and puts WN8 on the right, on the first baseline", () => {
    expect(valuesFor(".damast-tile-caption", "align-items")).toEqual(["first baseline"]);
    expect(valuesFor(".damast-tile-when", "display")).toEqual(["block"]);
    expect(valuesFor(".damast-tile-temp", "display")).toEqual(["block"]);
    expect(valuesFor(".damast-tile-temp", "white-space")).toEqual(["nowrap"]);
    expect(valuesFor(".damast-tile-wn8", "white-space")).toEqual(["nowrap"]);
    expect(valuesFor(".damast-tile-wn8", "text-align")).toEqual(["right"]);
    expect(valuesFor(".damast-tile-wn8", "flex")).toEqual(["none"]);
  });
});

describe("D14: cascade (spec 35 §2)", () => {
  it("staggers by 30 ms and lets the History plates rise in like the session tiles", () => {
    expect(token("motion-stagger")).toBe("30ms");
    expect(valuesFor(".damast-tiles > li", "animation").join(" ")).toMatch(/^rise-in /);
    expect(valuesFor(".damast-tiles > li", "animation-delay")).toEqual([
      "calc(var(--stagger, 0) * var(--motion-stagger))",
    ]);
  });
});

describe("D18: interruptible motion (spec 35 §2)", () => {
  it("opens and closes the entries of Jak to działa on a transition that can turn back", () => {
    expect(valuesFor(".how-body", "grid-template-rows")).toEqual(["0fr"]);
    expect(valuesFor('.how-body[data-open="true"]', "grid-template-rows")).toEqual(["1fr"]);
    expect(valuesFor(".how-body", "transition").join(" ")).toMatch(/grid-template-rows/);
  });

  it("shows and hides popups on transitions, also when the hidden attribute changes", () => {
    const transition = valuesFor(".popup-motion", "transition").join(" ");
    expect(transition).toMatch(/opacity/);
    expect(transition).toMatch(/transform/);
    expect(transition).toMatch(/display [^,]*allow-discrete/);
    expect(base).toMatch(/@starting-style\s*\{\s*\.popup-motion:not\(\[hidden\]\)/);
    for (const selector of [".damast-info-panel[hidden]", ".combobox-list[hidden]"])
      expect(valuesFor(selector, "display"), selector).toEqual(["none"]);
  });
});

describe("D20: shared element (spec 35 §2)", () => {
  it("names the Session plate for the transition from its History plate", () => {
    expect(valuesFor(".damast-card > .damast-plate", "view-transition-name")).toEqual([
      "damast-plate",
    ]);
    expect(valuesFor("::view-transition-group(damast-plate)", "animation-duration")).toEqual([
      "var(--motion-enter)",
    ]);
  });
});

describe("P8: spacing scale (spec 35 §3)", () => {
  it("has the steps 4, 8, 16, 32 (and 48, 64 between sections) as tokens", () => {
    expect(
      ["gap-xs", "gap-s", "gap-m", "gap-l", "gap-xl", "gap-xxl"].map((name) => token(name)),
    ).toEqual(["4px", "8px", "16px", "32px", "48px", "64px"]);
  });

  it("keeps a group tight and the groups apart: under the Damast plate and on Overview", () => {
    // The battle bar belongs to the plate (small), the row of numbers and actions is the next
    // group (large); inside it small steps.
    expect(valuesFor(".damast-strip", "margin")).toEqual(["var(--gap-s) 0 0"]);
    expect(valuesFor(".damast-row", "margin-top")).toEqual(["var(--gap-l)"]);
    expect(valuesFor(".damast-row", "gap")).toEqual(["var(--gap-m) var(--gap-l)"]);
    expect(valuesFor(".damast-summary", "gap")).toEqual(["var(--gap-s)"]);
    expect(valuesFor(".damast-numbers", "gap")).toEqual(["var(--gap-s) var(--gap-l)"]);
    expect(valuesFor(".damast-figures", "gap")).toEqual(["var(--gap-m)"]);
    expect(valuesFor(".damast-actions", "gap")).toEqual(["var(--gap-s)"]);
    // Overview: the cards apart, the parts of a card close.
    expect(valuesFor(".overview-grid", "gap")).toEqual(["var(--gap-l)"]);
    expect(valuesFor(".overview-session", "gap")).toEqual(["var(--gap-m)"]);
    expect(valuesFor(".overview-head", "gap")).toEqual(["var(--gap-m)"]);
    // Spec 36 B8: the card's parts are the plate's body (title and facts, numbers, note).
    expect(valuesFor(".steel-card-body", "gap")).toEqual(["var(--gap-m)"]);
    expect(valuesFor(".overview-session-figures", "gap")).toEqual(["var(--gap-m) var(--space-7)"]);
  });
});

describe("P10: one main action (spec 35 §3)", () => {
  it("fills the main action light, not in ember, and leaves the others as text", () => {
    expect(valuesFor(".button-primary", "background")).toEqual(["var(--text)"]);
    expect(valuesFor(".button-primary", "color")).toEqual(["var(--bg)"]);
    expect(valuesFor(".button", "background")).toEqual(["transparent"]);
    expect(valuesFor(".button", "border-color")).toEqual(["transparent"]);
  });
});

describe("P13: no glow without a meaning (spec 35 §3)", () => {
  it("drops the glows and gradients that carry neither temperature nor the hot spot", () => {
    // The window's two coloured glows, the hero card's gradient and halo, the always-on glow of
    // the large numbers and the placeholder's gradient.
    for (const name of [
      "glow-blue",
      "glow-orange",
      "accent-glow",
      "accent-glow-strong",
      "accent-hero-bg",
    ])
      expect(tokens, name).not.toMatch(new RegExp(`--${name}:`));
    expect(base).not.toMatch(
      /var\(--(glow-blue|glow-orange|accent-glow|accent-glow-strong|accent-hero-bg)\)/,
    );
    expect(valuesFor(".shell", "background")).toEqual(["var(--bg)"]);
    expect(valuesFor(".card-hero", "box-shadow")).toEqual([]);
    expect(valuesFor(".card-hero", "background")).toEqual([]);
    expect(valuesFor(".figure-main .figure-value", "text-shadow")).toEqual([]);
    expect(valuesFor(".battle-damage-value", "text-shadow")).toEqual([]);
    for (const value of valuesFor(".map-image", "background"))
      expect(value).not.toMatch(/gradient/);
    expect(valuesFor(".welcome", "background")).toEqual([]);
  });
});

describe("P15: contrast (spec 35 §3)", () => {
  /** A token's colour, following var() aliases. */
  const color = (name: string): string => {
    const value = token(name);
    const alias = /^var\(--([\w-]+)\)$/.exec(value);
    return alias ? color(alias[1]) : value;
  };
  const TEXTS = [
    "text",
    "text-strong",
    "text-body",
    "text-soft",
    "text-2",
    "text-3",
    "accent",
    "accent-link",
    "accent-link-hover",
    "accent-soft",
    "ember-core",
    "down",
    "team-enemy",
    "danger",
  ];
  /** Opaque grounds, and translucent fills laid over the window's ground. */
  const GROUNDS = [
    "bg",
    "bg-deep",
    "surface",
    "row-bg",
    "card-bg",
    "card-bg-hover",
    "control-bg",
    "control-bg-hover",
    "accent-bg",
  ];

  it("keeps every text colour at 4.5:1 or more on every ground", () => {
    const page = parseColor(color("bg"));
    const failures: string[] = [];
    for (const ground of GROUNDS) {
      const under = over(parseColor(color(ground)), page);
      for (const text of TEXTS) {
        const ratio = contrastRatio(over(parseColor(color(text)), under), under);
        if (ratio < 4.5) failures.push(`${text} on ${ground}: ${ratio.toFixed(2)}`);
      }
    }
    expect(failures).toEqual([]);
  });

  it("keeps the main action's text readable on its light fill", () => {
    expect(
      contrastRatio(parseColor(color("bg")), parseColor(color("text"))),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      contrastRatio(parseColor(color("bg")), parseColor(color("text-strong"))),
    ).toBeGreaterThanOrEqual(4.5);
  });
});

describe("P16: balanced headings (spec 35 §3)", () => {
  it("balances every heading and card title", () => {
    for (const selector of [
      "h1",
      "h2",
      "h3",
      "h4",
      ".page-title",
      ".section-title",
      ".flare-headline",
      ".damast-title",
      ".welcome-title",
    ])
      expect(valuesFor(selector, "text-wrap"), selector).toContain("balance");
  });
});

describe("P19: skeletons in the reserved place (spec 35 §3)", () => {
  it("fills a reserved area with a skeleton that shows only after 300 ms", () => {
    expect(valuesFor(".skeleton-area", "animation")).toEqual([
      "skeleton-in var(--motion-fast) var(--ease-out) var(--motion-skeleton-delay) both",
    ]);
    expect(valuesFor(".skeleton-area", "background")).toEqual(["var(--card-bg)"]);
    expect(valuesFor(".skeleton-chart", "aspect-ratio")).toEqual(["640 / 200"]);
  });

  it("does not flicker with reduced motion: still hidden for 300 ms, then there without a fade", () => {
    const reduced = all.filter(
      (rule) =>
        rule.media.includes("prefers-reduced-motion") && rule.selectors.includes(".skeleton"),
    );
    expect(reduced.map((rule) => rule.selectors)).toEqual([[".skeleton", ".skeleton-area"]]);
    expect(reduced[0].body).toMatch(
      /animation:\s*skeleton-in var\(--motion-instant\) var\(--ease-linear\) var\(--motion-skeleton-delay\)\s+both !important;/,
    );
  });
});

describe("P20: one flash for every confirmation (spec 35 §3)", () => {
  it("gives the confirmation flash one time and one curve", () => {
    expect(token("feedback-flash")).toBe("var(--ember-flash)");
    expect(token("feedback-ease")).toBe("var(--ease-out)");
    expect(valuesFor(".ember-flash", "animation")).toEqual([
      "ember-flash var(--feedback-flash) var(--feedback-ease) both",
    ]);
  });
});
