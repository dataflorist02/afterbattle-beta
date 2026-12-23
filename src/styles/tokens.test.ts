import { existsSync, readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { channelDistance, contrastRatio, parseColor } from "../test/color";

const css = readFileSync("src/styles/tokens.css", "utf8");

function token(name: string): string {
  const match = new RegExp(`--${name}:\\s*([^;]+);`).exec(css);
  if (!match) throw new Error(`missing token --${name}`);
  return match[1].trim();
}

/** WCAG contrast of two token colors (hex, rgba or, since spec 35 D11, oklch). */
function contrast(foreground: string, background: string): number {
  return contrastRatio(parseColor(foreground), parseColor(background));
}

describe("design tokens (spec 25 §3)", () => {
  it("keeps every text color at contrast 4.5:1 or more on the background", () => {
    for (const name of [
      "text",
      "text-strong",
      "text-body",
      "text-soft",
      "text-2",
      "text-3",
      "accent-link",
      "accent",
      "team-enemy",
      "danger",
    ]) {
      expect(contrast(token(name), token("bg")), name).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrast(token("text-on-accent"), token("accent"))).toBeGreaterThanOrEqual(4.5);
  });

  it("has one accent and no violet", () => {
    expect(token("accent")).toBe("#f08a3c");
    expect(css.toLowerCase()).not.toMatch(/violet|purple|#8b5cf6|#a78bfa|#7c3aed/);
  });

  it("loads only local woff2 files that exist, with no network font source", () => {
    const urls = [...css.matchAll(/url\("([^"]+)"\)/g)].map((match) => match[1]);
    expect(urls.length).toBe(12);
    for (const url of urls) {
      expect(url).toMatch(/^\.\.\/assets\/fonts\/[a-z0-9-]+\.woff2$/);
      expect(existsSync(`src/styles/${url}`), url).toBe(true);
    }
    expect(css).not.toMatch(/https?:|googleapis/);
  });

  it("has the brand palette of spec 29 §3 under new names only", () => {
    const palette: [string, string][] = [
      ["bg-deep", "#070b14"],
      ["surface", "#0d1422"],
      ["navy", "#16223a"],
      ["navy-hi", "#1e3156"],
      ["steel-line", "#8b97ab"],
      ["ember-lo", "#e0661f"],
      ["ember-deep", "#9a3a1a"],
      ["ember-white", "#ffebd0"],
      ["up", "var(--accent-soft)"],
      ["down", "#6e8fc6"],
      ["scroll-thumb", "rgba(139, 151, 171, 0.35)"],
      ["scroll-thumb-hover", "rgba(139, 151, 171, 0.6)"],
      ["scroll-thumb-active", "var(--accent)"],
    ];
    // Spec 35 D11: the ember tokens are written in OKLCH; they keep the palette's colors.
    for (const [name, value] of palette)
      if (value.startsWith("#") && token(name).startsWith("oklch("))
        expect(channelDistance(parseColor(token(name)), parseColor(value)), name).toBeLessThan(1);
      else expect(token(name), name).toBe(value);
    // Existing names stay (spec 29 §3): nothing is renamed.
    for (const name of ["accent", "accent-soft", "accent-link", "text-2", "bg", "danger"])
      expect(token(name), name).toBeTruthy();
    // No new token repeats an existing literal: each new color is written once.
    const literals = [...css.matchAll(/--[\w-]+:\s*(#[0-9a-f]{6})\s*;/gi)].map((m) =>
      m[1].toLowerCase(),
    );
    for (const [name, value] of palette.filter(
      ([name, value]) => value.startsWith("#") && token(name).startsWith("#"),
    ))
      expect(
        literals.filter((literal) => literal === value),
        name,
      ).toHaveLength(1);
    // A falling number reads on the background, and differs from a rising one.
    expect(contrast(token("down"), token("bg"))).toBeGreaterThanOrEqual(4.5);
    expect(token("down")).not.toBe(token("accent-soft"));
  });

  it("ships the OFL license for both new families", () => {
    expect(readFileSync("src/assets/fonts/OFL-Inter.txt", "utf8")).toContain(
      "SIL Open Font License, Version 1.1",
    );
    expect(readFileSync("src/assets/fonts/OFL-BigShoulders.txt", "utf8")).toContain(
      "SIL Open Font License, Version 1.1",
    );
  });
});

describe("names (E5-ui §2)", () => {
  const base = readFileSync("src/styles/base.css", "utf8");
  it("never wrap: one line with an ellipsis", () => {
    const rule = /\.truncate\s*\{([^}]*)\}/.exec(base)?.[1] ?? "";
    expect(rule).toMatch(/white-space:\s*nowrap/);
    expect(rule).toMatch(/text-overflow:\s*ellipsis/);
    expect(rule).toMatch(/overflow:\s*hidden/);
    expect(rule).toMatch(/min-width:\s*0/);
  });
});

describe("responsive grid (E5-ui §1)", () => {
  it("keeps the page to the left, up to 1840 px wide (spec 38, 2A)", () => {
    const layout = readFileSync("src/styles/layout.css", "utf8");
    expect(layout).toMatch(/\n\.page\s*\{[^}]*max-width:\s*1840px/);
    expect(readFileSync("src/styles/base.css", "utf8")).not.toMatch(/\n\s*\.page\s*\{/);
  });
});

describe("motion (E5-flare §7a)", () => {
  const base = readFileSync("src/styles/base.css", "utf8");
  const tokens = readFileSync("src/styles/tokens.css", "utf8");
  const reduced = base.slice(base.indexOf("@media (prefers-reduced-motion: reduce)"));

  it("has motion tokens next to the colors", () => {
    for (const [name, value] of [
      ["motion-fast", "100ms"],
      ["motion-base", "200ms"],
      ["motion-enter", "250ms"],
      ["motion-count", "600ms"],
    ])
      expect(tokens).toMatch(new RegExp(`--${name}:\\s*${value};`));
    expect(tokens).toMatch(/--ease-out:\s*cubic-bezier/);
    expect(tokens).toMatch(/--ease-in:\s*cubic-bezier/);
  });

  it("animates only transform and opacity (and the height of an opening explanation)", () => {
    const transitions = [...base.matchAll(/transition(?:-property)?:\s*([^;]+);/g)].map(
      (m) => m[1],
    );
    expect(transitions.length).toBeGreaterThan(3);
    for (const value of transitions)
      for (const part of value.split(","))
        // Spec 35 D18: display switches at the end of hiding (allow-discrete); it is not animated.
        if (!/^display\s.*allow-discrete$/.test(part.trim()))
          expect(part.trim().split(/\s+/)[0].replace("!important", ""), value).toMatch(
            /^(transform|opacity|grid-template-rows)$/,
          );
    // Spec 35 D18: the one height animation is the entries of "Jak to działa" (layout.css since
    // 1.1), in the enter time.
    expect(base).not.toMatch(/transition:[^;]*grid-template-rows/);
    expect(readFileSync("src/styles/layout.css", "utf8")).toMatch(
      /\n\.how-body \{[^}]*transition: grid-template-rows var\(--motion-enter\) var\(--ease-out\);/,
    );
    const frames = [...base.matchAll(/@keyframes [\w-]+\s*\{((?:[^{}]*\{[^}]*\})*)\s*\}/g)];
    expect(frames.length).toBeGreaterThanOrEqual(5);
    for (const [, body] of frames)
      for (const [, property] of body.matchAll(/([a-z-]+)\s*:/g))
        expect(property).toMatch(/^(transform|opacity)$/);
  });

  it("never loops an animation, except the loading pulse", () => {
    // Spec 29 §5: with no progress to show, the ember at the base pulses calmly (opacity only).
    const pulse = "animation: ember-pulse var(--motion-pulse) var(--ease-in-out) infinite;";
    // Spec 38, 2C: the session card of steel and its two loops are gone.
    expect(tokens).toMatch(/--motion-pulse:\s*1600ms;/);
    expect(base.split("infinite")).toHaveLength(2);
    expect(base).toMatch(
      /\.loading-pulse \.loading-hot \{\s*animation: ember-pulse var\(--motion-pulse\) var\(--ease-in-out\) infinite;/,
    );
    for (const [, value] of base.matchAll(/animation:\s*([^;]+);/g))
      if (pulse !== `animation: ${value};`) expect(value).not.toMatch(/infinite|alternate/);
  });

  it("draws the loading screen as spec 29 §5 says", () => {
    expect(base).toMatch(/\.loading-screen\s*\{[^}]*background:\s*var\(--bg-deep\);/);
    expect(base).toMatch(/\.loading-mark\s*\{[^}]*width:\s*clamp\(160px, 22vmin, 280px\);/);
    expect(base).toMatch(
      /\.loading-rise\s*\{[^}]*transform-origin:\s*50% 100%;[^}]*transition:\s*transform var\(--motion-progress\) var\(--ease-out\);/,
    );
    expect(base).toMatch(
      /\.loading-out\s*\{[^}]*opacity:\s*0;[^}]*transition:\s*opacity var\(--motion-base\)/,
    );
    expect(tokens).toMatch(/--motion-progress:\s*300ms;/);
    expect(base).toMatch(
      /@keyframes ember-pulse\s*\{\s*0%,\s*100%\s*\{\s*opacity:\s*1;\s*\}\s*50%\s*\{\s*opacity:\s*0\.7;\s*\}\s*\}/,
    );
  });

  it("turns off movement for prefers-reduced-motion", () => {
    expect(reduced).toMatch(/animation:\s*none\s*!important/);
    expect(reduced).toMatch(/transition-property:\s*opacity\s*!important/);
  });
});

describe("navigation rail and history rows (E5-flare-fix2)", () => {
  const base = readFileSync("src/styles/base.css", "utf8");
  const tokens = readFileSync("src/styles/tokens.css", "utf8");
  it("keeps the rail in the window and lets it scroll only on its own (spec 37, 38)", () => {
    const layout = readFileSync("src/styles/layout.css", "utf8");
    const rail = /\n\.rail \{([^}]*)\}/.exec(layout)?.[1] ?? "";
    expect(rail).toMatch(/position:\s*sticky/);
    expect(rail).toMatch(/top:\s*0;/);
    expect(rail).toMatch(/height:\s*100vh;/);
    expect(rail).toMatch(/overflow-y:\s*auto/);
    expect(rail).toMatch(/flex:\s*0 0 var\(--rail-width\)/);
    expect(layout).toMatch(/\.rail-logo,\s*\.rail-link,\s*\.rail-icon\s*\{\s*flex:\s*none;/);
  });
  it("enters history rows in 320 ms over 6 px with the ease-out token", () => {
    expect(tokens).toMatch(/--motion-row:\s*320ms;/);
    expect(base).toMatch(
      /\.row-enter \{[^}]*animation:\s*row-in var\(--motion-row\) var\(--ease-out\) both/,
    );
    expect(base).toMatch(
      /@keyframes row-in \{\s*from \{\s*opacity:\s*0;\s*transform:\s*translateY\(6px\)/,
    );
    expect(base).toMatch(/\.screen-still \{\s*animation:\s*none/);
  });
});

describe("scrollbar and title bar (spec 29 §4, §7)", () => {
  const base = readFileSync("src/styles/base.css", "utf8");

  it("gives every scrolling area a thin bar in the brand colors, by standard CSS only", () => {
    expect(base).toMatch(
      /\*\s*\{\s*scrollbar-width:\s*thin;\s*scrollbar-color:\s*var\(--scroll-thumb\) transparent;\s*\}/,
    );
    expect(base).toMatch(
      /\*:hover\s*\{\s*scrollbar-color:\s*var\(--scroll-thumb-hover\) transparent;\s*\}/,
    );
    expect(base).toMatch(
      /\*:active\s*\{\s*scrollbar-color:\s*var\(--scroll-thumb-active\) transparent;\s*\}/,
    );
    // Dragging wins over hovering: the :active rule comes after :hover.
    expect(base.indexOf("*:active {")).toBeGreaterThan(base.indexOf("*:hover {"));
    expect(base).not.toMatch(/::-webkit-scrollbar/);
  });

  it("keeps the title bar clear over the background, on the ground after a scroll (spec 38)", () => {
    const layout = readFileSync("src/styles/layout.css", "utf8");
    expect(layout).toMatch(
      /\.titlebar::before\s*\{[^}]*background:\s*var\(--bg\);[^}]*opacity: 0;/,
    );
    expect(layout).toMatch(/\.titlebar\[data-solid\]::before\s*\{\s*opacity: 1;/);
  });
});

describe("changed numbers (spec 29 §6)", () => {
  const base = readFileSync("src/styles/base.css", "utf8");

  it("count in tabular digits and show the direction by a fading overlay, never by color motion", () => {
    expect(base).toMatch(/\.num\s*\{[^}]*font-variant-numeric:\s*tabular-nums;/);
    expect(base).toMatch(
      /\.figure-delta\s*\{[^}]*position:\s*absolute;[^}]*animation:\s*delta-fade var\(--motion-delta\) var\(--ease-linear\) both;/,
    );
    expect(base).toMatch(/\.figure-up\s*\{\s*color:\s*var\(--up\);\s*\}/);
    expect(base).toMatch(/\.figure-down\s*\{\s*color:\s*var\(--down\);\s*\}/);
    // Visible for 1 s of 1.4 s, then 400 ms of fading.
    expect(base).toMatch(
      /@keyframes delta-fade\s*\{\s*0%,\s*71\.4%\s*\{\s*opacity:\s*1;\s*\}\s*100%\s*\{\s*opacity:\s*0;\s*\}\s*\}/,
    );
  });
});

describe("snappy motion (spec 31 §2)", () => {
  const base = readFileSync("src/styles/base.css", "utf8");
  const tokens = readFileSync("src/styles/tokens.css", "utf8");
  const ms = (name: string) => {
    const match = new RegExp(`--${name}:\\s*(\\d+)ms;`).exec(tokens);
    if (!match) throw new Error(`missing time token --${name}`);
    return Number(match[1]);
  };

  it("keeps the thresholds of the table in the tokens", () => {
    expect(ms("motion-base")).toBeGreaterThanOrEqual(150);
    expect(ms("motion-base")).toBeLessThanOrEqual(200);
    expect(ms("motion-hover")).toBeGreaterThanOrEqual(120);
    expect(ms("motion-hover")).toBeLessThanOrEqual(150);
    expect(ms("motion-enter")).toBeLessThanOrEqual(250);
    expect(ms("motion-count")).toBe(600);
    expect(ms("motion-instant")).toBe(0);
    expect(ms("motion-skeleton-delay")).toBe(300);
  });

  it("writes no time or curve outside the tokens, in CSS and in components", () => {
    const declarations = [
      ...base.matchAll(/(?:transition|animation)(?:-[a-z-]+)?:\s*([^;]+);/g),
    ].map((match) => match[1]);
    expect(declarations.length).toBeGreaterThan(10);
    for (const value of declarations) {
      const literal = value.replace(/var\(--[\w-]+(?:,\s*[^)]*)?\)/g, "");
      expect(literal, value).not.toMatch(
        /\d(?:ms|s)\b|cubic-bezier|steps\(|\bease\b|ease-|\blinear\b/,
      );
    }
    const walk = (dir: string): string[] =>
      readdirSync(`src/${dir}`).flatMap((name) => {
        const path = dir ? `${dir}/${name}` : name;
        return /\.\w+$/.test(name) ? [path] : walk(path);
      });
    const files = walk("").filter(
      (file) => /\.(tsx|css)$/.test(file) && !/test|tokens\.css$/.test(file),
    );
    expect(files.length).toBeGreaterThan(20);
    for (const file of files) {
      const text = readFileSync(`src/${file}`, "utf8");
      expect(text, file).not.toMatch(/cubic-bezier/);
      if (file.endsWith(".tsx")) expect(text, file).not.toMatch(/\b\d+\s?ms\b|\d(?:ms|s)["'`]/);
    }
  });

  it("moves a screen in by a fade with a rise of at most 8 px in the base time", () => {
    const frames = /@keyframes screen-in\s*\{\s*from\s*\{([^}]*)\}/.exec(base)?.[1] ?? "";
    const rise = Number(/translateY\((\d+)px\)/.exec(frames)?.[1]);
    expect(frames).toMatch(/opacity:\s*0/);
    expect(rise).toBeGreaterThan(0);
    expect(rise).toBeLessThanOrEqual(8);
    expect(base).toMatch(/\.screen\s*\{[^}]*animation:\s*screen-in var\(--motion-base\)/);
  });

  it("presses buttons at once: no transition on :active, scale of at most 2%", () => {
    const pressed =
      /([^{}]*:active[^{}]*)\{([^}]*transition-duration:\s*var\(--motion-instant\)[^}]*)\}/.exec(
        base.replace(/\/\*[\s\S]*?\*\//g, ""),
      );
    expect(pressed, "an :active rule without delay").not.toBeNull();
    const selectors = (pressed?.[1] ?? "").split(",").map((part) => part.trim());
    for (const selector of [".button:active", ".segment:active"])
      expect(selectors, selector).toContain(selector);
    const scale = Number(/transform:\s*scale\(([\d.]+)\)/.exec(pressed?.[2] ?? "")?.[1]);
    expect(scale).toBeGreaterThanOrEqual(0.98);
    expect(scale).toBeLessThan(1);
  });

  it("keeps a page as tall as the window while a screen loads (no layout shift, CLS 0)", () => {
    const layout = readFileSync("src/styles/layout.css", "utf8");
    expect(layout).toMatch(/\n\.page \{[^}]*min-height:\s*100vh;/);
  });

  it("fades the focus ring in the hover time", () => {
    expect(base).toMatch(
      /:focus-visible::before\s*\{\s*opacity:\s*1;\s*transition:\s*opacity var\(--motion-hover\)/,
    );
  });

  it("shows a loading skeleton only after 300 ms, in a box of a fixed height", () => {
    expect(base).toMatch(/\.skeleton\s*\{[^}]*height:\s*120px;/);
    expect(base).toMatch(
      /\.skeleton\s*\{[^}]*animation:\s*skeleton-in var\(--motion-fast\) var\(--ease-out\) var\(--motion-skeleton-delay\) both;/,
    );
    expect(base).toMatch(/@keyframes skeleton-in\s*\{\s*from\s*\{\s*opacity:\s*0;/);
  });
});

describe("Settings (spec 38, stage 3)", () => {
  const layout = readFileSync("src/styles/layout.css", "utf8");
  const rule = (selector: string) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(?:^|\\})\\s*${escaped}\\s*\\{([^}]*)\\}`, "m").exec(layout)?.[1] ?? "";
  };

  it("switches move in the hover time and 'Zapisano' fades out", () => {
    // The knob slides (transform), the accent fill fades in (opacity): only these two move.
    expect(rule(".switch::before")).toMatch(/transition:\s*opacity var\(--motion-hover\)/);
    expect(rule(".switch::after")).toMatch(/transition:\s*transform var\(--motion-hover\)/);
    expect(rule(".setting-saved")).toMatch(/transition:\s*opacity var\(--motion-hover\)/);
    expect(rule('.setting-saved[data-shown="false"]')).toMatch(/opacity:\s*0/);
  });

  it("draws no card and no line, and gives a switch a target of 44 px", () => {
    for (const selector of [".settings", ".setting", ".how-entry"])
      expect(rule(selector), selector).not.toMatch(/border|background|box-shadow/);
    expect(rule(".switch-target")).toMatch(/min-height:\s*var\(--target-min\)/);
  });
});

describe("spacing and radii (spec 31 §5)", () => {
  const base = readFileSync("src/styles/base.css", "utf8");
  const declarations = (property: RegExp) =>
    base
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => property.test(line));

  it("puts margins, paddings and gaps on the 4 px grid (hairlines up to 3 px aside)", () => {
    for (const line of declarations(/^(margin|padding|gap|row-gap|column-gap)[\w-]*:/))
      for (const [, value] of line.matchAll(/(-?\d+(?:\.\d+)?)px/g)) {
        const px = Math.abs(Number(value));
        if (px <= 3) continue;
        expect(px % 4, line).toBe(0);
      }
  });

  it("takes radii from the tokens, except thin bars and pills", () => {
    for (const line of declarations(/^border-radius:/)) {
      const value = line.replace(/^border-radius:\s*|;$/g, "");
      if (/var\(--radius-[\w-]+\)|^inherit$|^50%$|^999px$/.test(value)) continue;
      // A bar or a swatch a few pixels high is rounded by half its height.
      for (const [, px] of value.matchAll(/(\d+)px/g))
        expect(Number(px), line).toBeLessThanOrEqual(6);
    }
  });
});

describe("Your results among other players (spec 32 §3, spec 38 stage 5)", () => {
  const layout = readFileSync("src/styles/layout.css", "utf8");
  const rules = [...layout.matchAll(/([^{}]*\.players-[^{}]*)\{([^}]*)\}/g)];

  it("draws the track, its middle half, the median and the player's marker, and keeps them still", () => {
    const selectors = rules.map((match) => match[1].trim()).join("\n");
    for (const part of [".players-track", ".players-half", ".players-median", ".players-own"])
      expect(selectors).toContain(part);
    for (const [, selector, body] of rules)
      expect(body, selector).not.toMatch(/transition|animation/);
  });
});

describe("Żar tokens (spec 33 §2)", () => {
  const tokens = readFileSync("src/styles/tokens.css", "utf8");

  it("names the temperature colors from the spec 29 palette, frost being today's falling color", () => {
    expect(token("ember-hot")).toBe("var(--accent)");
    expect(token("frost")).toBe("var(--down)");
    // Spec 35 D11: written in OKLCH (the same colors, src/styles/e15.test.ts).
    expect(token("ember-core")).toMatch(/^oklch\(/);
    expect(token("steel")).toMatch(/^oklch\(/);
    expect(token("ember-glow")).toMatch(/^oklch\([^)]*\/ 0\.45\)$/);
    // "As usual" is a quiet steel, far from both ends of the scale.
    expect(token("steel")).not.toBe(token("steel-line"));
  });

  it("has the ember times", () => {
    for (const [name, value] of [
      ["ember-heat", "1600ms"],
      ["ember-flash", "1400ms"],
    ])
      expect(tokens).toMatch(new RegExp(`--${name}:\\s*${value};`));
  });

  it("defines the ember tokens in one place only", () => {
    const walk = (dir: string): string[] =>
      readdirSync(dir).flatMap((name) =>
        /\.(css|tsx?)$/.test(name)
          ? [`${dir}/${name}`]
          : /\.\w+$/.test(name)
            ? []
            : walk(`${dir}/${name}`),
      );
    const definitions = walk("src")
      .filter((file) => !file.endsWith("tokens.css") && !/\.test\.tsx?$/.test(file))
      .filter((file) =>
        /--(ember-(hot|core|glow|heat|sweep|breathe|flash)|steel|frost)\s*:/.test(
          readFileSync(file, "utf8"),
        ),
      );
    expect(definitions).toEqual([]);
  });
});

describe("Żar motion (spec 33 §1, §2)", () => {
  const base = readFileSync("src/styles/base.css", "utf8");
  const rule = (selector: string) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(?:^|\\})\\s*${escaped}\\s*\\{([^}]*)\\}`, "m").exec(base)?.[1] ?? "";
  };
  // The reduced-motion block itself (to its closing brace), not the rest of the file after it.
  const reduced = (() => {
    const start = base.indexOf("@media (prefers-reduced-motion: reduce)");
    let depth = 0;
    for (let index = base.indexOf("{", start); index < base.length; index++) {
      if (base[index] === "{") depth++;
      if (base[index] === "}" && --depth === 0) return base.slice(start, index + 1);
    }
    return base.slice(start);
  })();
  const frames = (name: string) =>
    new RegExp(`@keyframes ${name}\\s*\\{((?:[^{}]*\\{[^}]*\\})*)\\s*\\}`).exec(base)?.[1] ?? "";

  it("colors a temperature from the ember tokens, the shade mixed by the intensity", () => {
    expect(rule('[data-temp="usual"]')).toMatch(/--temp-color:\s*var\(--steel\);/);
    expect(rule('[data-temp="warmer"]')).toMatch(
      /--temp-color:\s*color-mix\(\s*in oklab,\s*var\(--ember-hot\) calc\([^)]*var\(--heat, 0\)\),\s*var\(--steel\)\s*\);/,
    );
    expect(rule('[data-temp="cooler"]')).toMatch(
      /--temp-color:\s*color-mix\(\s*in oklab,\s*var\(--frost\) calc\([^)]*var\(--heat, 0\)\),\s*var\(--steel\)\s*\);/,
    );
  });

  it("heats a changed number after its count and flashes a completed goal", () => {
    expect(rule(".ember-heat")).toMatch(
      /animation:\s*ember-heat var\(--ember-heat\) var\(--ease-out\) var\(--motion-count\) both;/,
    );
    expect(rule(".ember-flash")).toMatch(
      // Spec 35 P20: the shared confirmation tokens (the same 1400 ms and ease-out).
      /animation:\s*ember-flash var\(--feedback-flash\) var\(--feedback-ease\) both;/,
    );
    // Spec 36 B8: the sparks over a warmer session card are gone.
    expect(base).not.toMatch(/ember-spark/);
    for (const name of ["ember-heat", "ember-flash"]) expect(frames(name), name).toMatch(/opacity/);
  });

  it("has no motion with reduced motion; temperature stays", () => {
    expect(reduced).toMatch(/animation:\s*none\s*!important/);
    expect(reduced).not.toMatch(/data-temp/);
  });
});

describe("nested radii (spec 35 P14)", () => {
  const px = (name: string): number => {
    const value = token(name);
    const plain = /^(\d+(?:\.\d+)?)px$/.exec(value);
    if (plain) return Number(plain[1]);
    const nested =
      /^max\(var\(--radius-min\), calc\(var\(--([\w-]+)\) - var\(--([\w-]+)\)\)\)$/.exec(value);
    if (nested) return Math.max(px("radius-min"), px(nested[1]) - px(nested[2]));
    const alias = /^var\(--([\w-]+)\)$/.exec(value);
    if (alias) return px(alias[1]);
    throw new Error(`--${name}: ${value}`);
  };
  const base = readFileSync("src/styles/base.css", "utf8");
  /** The declarations of the rule whose selector list is exactly `selector`. */
  const rule = (selector: string) => {
    const start = base.indexOf(`\n${selector} {\n`);
    expect(start, selector).toBeGreaterThan(-1);
    return base.slice(start, base.indexOf("}", start));
  };

  it("makes every inner radius the outer one minus the gap, 4 px at least", () => {
    expect(px("radius-min")).toBe(4);
    for (const [inner, outer, gap] of [["radius-in-small", "radius-small", "space-1"]])
      expect(px(inner), inner).toBe(Math.max(4, px(outer) - px(gap)));
    expect(px("radius-in-small")).toBe(4);
  });

  it("uses them where a rounded box sits inside another", () => {
    // An option in the list of a combobox.
    expect(rule(".combobox-option,\n.combobox-empty")).toMatch(
      /border-radius: var\(--radius-in-small\);/,
    );
  });
});
