import { readFileSync, readdirSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { channelDistance, contrastRatio, mix, oklchOf, over, parseColor } from "../test/color";

/**
 * Spec 35 §2 (E15, 20 details of the UI): rules that must hold in the style sheets. The sheets
 * are read as text; a rule is a selector list and its declarations, at-rules unwrapped.
 */
const base = readFileSync("src/styles/base.css", "utf8");
const layout = readFileSync("src/styles/layout.css", "utf8");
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

const all = [...rules(tokens), ...rules(base), ...rules(layout)];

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
    for (const selector of [".num", ".table"])
      expect(valuesFor(selector, "font-variant-numeric"), selector).toContain("tabular-nums");
  });
});

describe("D4: no layout shift (spec 35 §2)", () => {
  it("reserves the box of the Damast plate and of the tank's chart before their data", () => {
    expect(valuesFor(".damast-plate", "aspect-ratio")).toContain("940 / 440");
    expect(valuesFor(".tank-chart", "height")).toEqual(["230px"]);
    // Its outline keeps the place of the heading, the bars and the ends.
    expect(valuesFor(".outline-tank", "height")).toEqual(["290px"]);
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

  // Spec 37 point 10 (reverses "mixed in oklch"): from ember to steel the shorter way round the
  // hue circle leads through pink, the color of an error; oklab goes straight.
  const color = (name: string) => {
    const value = token(name);
    const to = /^var\(--([\w-]+)\)$/.exec(value);
    return parseColor(to ? token(to[1]) : value);
  };
  const space = (value: string) =>
    /color-mix\(\s*in (oklab|oklch),/.exec(value)?.[1] as "oklab" | "oklch";

  it("mixes the temperature scale in oklab", () => {
    for (const selector of ['[data-temp="warmer"]', '[data-temp="cooler"]'])
      expect(space(valuesFor(selector, "--temp-color").join(" ")), selector).toBe("oklab");
    expect(base).not.toMatch(/in oklch/);
    expect(base).not.toMatch(
      /color-mix\(\s*in srgb,\s*var\(--(ember-hot|frost)\)[^)]*var\(--steel/,
    );
  });

  it("keeps every step of warmer between red and yellow, never the pink of an error", () => {
    const warmer = space(valuesFor('[data-temp="warmer"]', "--temp-color").join(" "));
    const [hot, steel, bg] = [color("accent"), color("steel"), color("bg")];
    for (let heat = 0; heat <= 1.0001; heat += 0.05) {
      const step = mix(hot, steel, 0.55 + 0.45 * heat, warmer);
      const { h } = oklchOf(step);
      expect(h, `hue at heat ${heat.toFixed(2)}`).toBeGreaterThanOrEqual(30);
      expect(h, `hue at heat ${heat.toFixed(2)}`).toBeLessThanOrEqual(100);
      // Not less readable than the oklch mix it replaces.
      const before = mix(hot, steel, 0.55 + 0.45 * heat, "oklch");
      expect(contrastRatio(step, bg)).toBeGreaterThanOrEqual(contrastRatio(before, bg) - 0.01);
    }
  });

  it("keeps every step of cooler blue", () => {
    const cooler = space(valuesFor('[data-temp="cooler"]', "--temp-color").join(" "));
    for (let heat = 0; heat <= 1.0001; heat += 0.05) {
      const { h } = oklchOf(mix(color("frost"), color("steel"), 0.55 + 0.45 * heat, cooler));
      expect(h).toBeGreaterThan(240);
      expect(h).toBeLessThan(280);
    }
  });
});

describe("D12: no widows (spec 35 §2)", () => {
  it("wraps explanations with text-wrap: pretty", () => {
    expect(valuesFor(".how-body", "text-wrap")).toContain("pretty");
  });
});

describe("D16: affordance (spec 35 §2)", () => {
  it("answers the pointer on every row that opens something", () => {
    expect(valuesFor(".row-link", "cursor")).toContain("pointer");
    expect(valuesFor(".tank-bar", "cursor")).toContain("pointer");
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
    expect(valuesFor(".combobox-list", "transform-origin")).toContain("var(--popup-origin, 50% 0)");
    expect(valuesFor(".combobox-list[hidden]", "transform")).toEqual(["scale(0.96)"]);
  });
});

describe("D15: line length (spec 35 §2)", () => {
  it("keeps running text at 65 characters a line at most", () => {
    for (const selector of [".how-body p", ".state p", "p.muted"])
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
    for (const selector of [".button", ".segment"])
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
    expect(values.length).toBeGreaterThan(4);
    for (const value of values) expect(value).toMatch(/^var\(--leading-(text|label|number)\)$/);
    expect(valuesFor("body", "line-height")).toEqual(["var(--leading-text)"]);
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
    for (const selector of [".combobox-list[hidden]"])
      expect(valuesFor(selector, "display"), selector).toEqual(["none"]);
  });
});

describe("D20: shared element (spec 35 §2)", () => {
  it("moves only the number and the plate, 420 ms, without a cross-fade of the page", () => {
    // Spec 38, 4C: the names are given by the page for one transition, never by the style sheet.
    expect(valuesFor(".session-plate", "view-transition-name")).toEqual([]);
    for (const name of ["liczba", "plyta"])
      expect(valuesFor(`::view-transition-group(${name})`, "animation-duration")).toEqual([
        "var(--motion-travel)",
      ]);
    expect(token("motion-travel")).toBe("420ms");
    expect(token("ease-travel")).toBe("cubic-bezier(0.2, 0.75, 0.2, 1)");
    expect(valuesFor("::view-transition-old(root)", "display")).toEqual(["none"]);
    expect(valuesFor("::view-transition-new(root)", "animation")).toEqual(["none"]);
  });
});

describe("P8: spacing scale (spec 35 §3)", () => {
  it("has the steps 4, 8, 16, 32 (and 48, 64 between sections) as tokens", () => {
    expect(
      ["gap-xs", "gap-s", "gap-m", "gap-l", "gap-xl", "gap-xxl"].map((name) => token(name)),
    ).toEqual(["4px", "8px", "16px", "32px", "48px", "64px"]);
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
    expect(readFileSync("src/styles/layout.css", "utf8")).toMatch(
      /\n\.shell \{[^}]*background: var\(--bg\);/,
    );
    expect(valuesFor(".card-hero", "box-shadow")).toEqual([]);
    expect(valuesFor(".card-hero", "background")).toEqual([]);
    for (const value of valuesFor(".vehicle-image", "background"))
      expect(value).not.toMatch(/gradient/);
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
    for (const selector of ["h1", "h2", "h3", "h4", ".page-title", ".section-title"])
      expect(valuesFor(selector, "text-wrap"), selector).toContain("balance");
  });
});

describe("P19: skeletons in the reserved place (spec 35 §3)", () => {
  it("fills a reserved area with a skeleton that shows only after 300 ms", () => {
    expect(valuesFor(".skeleton-area", "animation")).toEqual([
      "skeleton-in var(--motion-fast) var(--ease-out) var(--motion-skeleton-delay) both",
    ]);
    expect(valuesFor(".skeleton-area", "background")).toEqual(["var(--card-bg)"]);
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
