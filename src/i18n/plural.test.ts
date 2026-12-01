import { describe, expect, it } from "vitest";
import { NBSP } from "../lib/format";
import { fillCounts } from "./ui";

// Spec 35 §4c: every text with a number next to a noun takes the plural function: a template
// writes {name|noun} or {name|noun:case} and gets the number with its form.
describe("counts in the texts (spec 35 §4c)", () => {
  it("declines a marked number in Polish, in the asked case", () => {
    const text = "{n|bitwa}; w {n|bitwa:loc}; {n|sesja:acc} temu; 1 z {n|bitwa:gen}";
    expect(fillCounts(text, { n: 1 }, "pl")).toBe(
      `1${NBSP}bitwa; w 1${NBSP}bitwie; 1${NBSP}sesję temu; 1 z 1${NBSP}bitwy`,
    );
    expect(fillCounts(text, { n: 22 }, "pl")).toBe(
      `22${NBSP}bitwy; w 22${NBSP}bitwach; 22${NBSP}sesje temu; 1 z 22${NBSP}bitew`,
    );
    expect(fillCounts(text, { n: 5 }, "pl")).toBe(
      `5${NBSP}bitew; w 5${NBSP}bitwach; 5${NBSP}sesji temu; 1 z 5${NBSP}bitew`,
    );
  });

  it("takes a number given as formatted text too", () => {
    expect(fillCounts("{n|bitwa}", { n: `1${NBSP}234` }, "pl")).toBe(`1${NBSP}234${NBSP}bitwy`);
    expect(fillCounts("{n|bitwa}", { n: "2,5" }, "pl")).toBe(`2,5${NBSP}bitwy`);
  });

  it("uses one and other in English", () => {
    expect(fillCounts("{n|bitwa} ago", { n: 1 }, "en")).toBe(`1${NBSP}battle ago`);
    expect(fillCounts("{n|sesja:acc} ago", { n: 2 }, "en")).toBe(`2${NBSP}sessions ago`);
  });

  it("declines a fixed number written in the template", () => {
    expect(fillCounts("po {3|bitwa:loc}, od {200|wynik:gen}", undefined, "pl")).toBe(
      `po 3${NBSP}bitwach, od 200${NBSP}wyników`,
    );
    expect(fillCounts("after {3|bitwa}", undefined, "en")).toBe(`after 3${NBSP}battles`);
  });

  it("puts a share of something before the genitive plural, never the marker itself", () => {
    expect(fillCounts("co najmniej {n|bitwa}", { n: "35%" }, "pl")).toBe(
      `co najmniej 35%${NBSP}bitew`,
    );
    expect(fillCounts("{n|bitwa}", { n: "—" }, "pl")).toBe(`—${NBSP}bitew`);
  });

  it("leaves plain placeholders to the caller", () => {
    expect(fillCounts("{map}: {n|bitwa}", { n: 4 }, "pl")).toBe(`{map}: 4${NBSP}bitwy`);
  });
});

describe("no number + noun written by hand (spec 35 §4c)", () => {
  // The counted nouns: a number or a number placeholder right before one of these must go
  // through the plural function ({name|noun:case} or countOf) instead.
  const NOUN =
    /(?:\{\w+\}|\$\{[^}]+\}|(?<![\p{L}\d])\d+)[ \u00a0]+(bitw\p{L}*|bitew|sesj\p{L}*|czołg\p{L}*|wygran\p{L}*|porażk\p{L}*|porażek|punkt\p{L}*|dni\b|dzie\p{L}*|minut\p{L}*|map(?:a|y|ie|ach|ę)?\b|cel(?:e|ów|ach)?\b|obrażeń|obrażeni\p{L}*|pojazd\p{L}*|wynik\p{L}*)/u;

  it("finds none in the Polish texts", async () => {
    const { uiTexts, neutralPl } = await import("./ui");
    const texts = { ...uiTexts.pl, ...neutralPl };
    const found = Object.entries(texts)
      .filter(([, text]) => NOUN.test(text ?? ""))
      .map(([key, text]) => `${key}: ${text}`);
    expect(found).toEqual([]);
  });

  it("finds none in the code that builds Polish text", async () => {
    const { readFileSync, readdirSync, statSync } = await import("node:fs");
    const sources = (root: string): string[] =>
      readdirSync(root).flatMap((name) => {
        const path = `${root}/${name}`;
        if (statSync(path).isDirectory()) return sources(path);
        // The dictionaries: ui.ts is read above (its English half is not Polish); legacy.ts
        // holds the old screens' texts, of which only the attempts card is still shown.
        if (path.endsWith("i18n/ui.ts") || path.endsWith("i18n/legacy.ts")) return [];
        return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) && !path.includes("/test/")
          ? [path]
          : [];
      });
    const found: string[] = [];
    for (const path of sources("src")) {
      // Comments may quote examples; the code may not.
      const code = readFileSync(path, "utf8")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
      for (const line of code.split("\n"))
        if (NOUN.test(line)) found.push(`${path}: ${line.trim()}`);
    }
    expect(found).toEqual([]);
  });
});
