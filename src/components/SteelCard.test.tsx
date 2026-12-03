import { act, cleanup, render, renderHook } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { STEEL_STATES, heatOf, type SteelState } from "../lib/ember";
import { TEXT_ZONE, fileName } from "../../tools/steel/textures.mjs";
import { useWindowBackground } from "./Ember";
import { GLINTS, SteelCard } from "./SteelCard";

function reduceMotion() {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("reduce"),
    media: query,
    addEventListener() {},
    removeEventListener() {},
  }));
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete document.documentElement.dataset.window;
  delete document.documentElement.dataset.hidden;
});

const card = (change: number | null, calm = false) =>
  render(
    <SteelCard heat={change === null ? null : heatOf(change)} calm={calm} aria-label="Sesja">
      <p>3 452</p>
    </SteelCard>,
  ).container.querySelector<HTMLElement>(".steel-card")!;

describe("the session card as a plate of steel (spec 36 B8)", () => {
  it.each([
    [42, "glowing"],
    [20, "hot"],
    [8, "warm"],
    [0, "clean"],
    [null, "clean"],
    [-8, "cool"],
    [-20, "frosted"],
    [-42, "frozen"],
  ] as const)("at %s%% shows the %s plate", (change, state) => {
    const element = card(change);
    expect(element).toHaveAttribute("data-steel", state);
    // All seven layers lie in the card; only the state's one is shown: a change of state is a
    // cross-fade of two layers' opacity.
    const layers = [...element.querySelectorAll<HTMLElement>(".steel-layer")];
    expect(layers.map((layer) => layer.dataset.layer)).toEqual([...STEEL_STATES]);
    expect(
      layers.filter((layer) => layer.dataset.on === "true").map((l) => l.dataset.layer),
    ).toEqual([state]);
    expect(element.querySelector(".steel-layers")).toHaveAttribute("aria-hidden", "true");
    expect(element).toHaveTextContent("3 452");
  });

  it("pulses a glow at the right end only when hot or glowing", () => {
    const pulsing = (change: number) => card(change).querySelector(".steel-pulse") !== null;
    expect(pulsing(42)).toBe(true);
    expect(pulsing(20)).toBe(true);
    for (const change of [8, 0, -8, -20, -42]) expect(pulsing(change), String(change)).toBe(false);
  });

  it("glints at most five single crystals, only when frosted or frozen", () => {
    const glints = (change: number) => card(change).querySelectorAll(".steel-glint").length;
    expect(GLINTS).toEqual({ frosted: 3, frozen: 5 });
    expect(glints(-20)).toBe(3);
    expect(glints(-42)).toBe(5);
    for (const change of [42, 20, 8, 0, -8]) expect(glints(change), String(change)).toBe(0);
    const frozen = card(-42);
    expect(frozen.querySelector(".steel-glints")).toHaveAttribute("aria-hidden", "true");
    // In fixed places on the frost, at the right end of the plate.
    for (const glint of frozen.querySelectorAll<HTMLElement>(".steel-glint"))
      expect(parseFloat(glint.style.left)).toBeGreaterThan(66);
  });

  it("has no floating sparks and no moving shine in any state", () => {
    for (const change of [42, 20, 8, 0, -8, -20, -42]) {
      const element = card(change);
      expect(element.querySelector(".ember-spark, .ember-sparks, .ember-sweep")).toBeNull();
    }
  });

  it("the calmer card of Overview keeps the plate and drops the pulse and the glints", () => {
    for (const change of [42, -42]) {
      const element = card(change, true);
      expect(element).toHaveAttribute("data-steel", change > 0 ? "glowing" : "frozen");
      expect(element.querySelector(".steel-pulse, .steel-glint")).toBeNull();
    }
  });

  it("with reduced motion shows the final state: the plate, a still glow, no glints", () => {
    reduceMotion();
    expect(card(-42).querySelector(".steel-glint")).toBeNull();
    const hot = card(42);
    expect(hot).toHaveAttribute("data-steel", "glowing");
    expect(hot.querySelector(".steel-pulse")).not.toBeNull();
  });
});

describe("animations run while the window is visible, also without focus (spec 36 B8)", () => {
  it("marks the page hidden only when the document is hidden, not on blur", () => {
    renderHook(() => useWindowBackground());
    const root = document.documentElement;
    expect(root.dataset.hidden).toBeUndefined();
    act(() => {
      window.dispatchEvent(new Event("blur"));
    });
    // No focus: the hot spot's breath stands still as before, the card's motion goes on.
    expect(root.dataset.window).toBe("background");
    expect(root.dataset.hidden).toBeUndefined();
    const state = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(root.dataset.hidden).toBe("true");
    state.mockReturnValue("visible");
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(root.dataset.hidden).toBeUndefined();
  });

  it("starts hidden when the app opens minimised, and clears the mark when it goes away", () => {
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    const { unmount } = renderHook(() => useWindowBackground());
    expect(document.documentElement.dataset.hidden).toBe("true");
    unmount();
    expect(document.documentElement.dataset.hidden).toBeUndefined();
  });
});

describe("the card's rules in the style sheet (spec 36 B8)", () => {
  const base = readFileSync("src/styles/base.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const tokens = readFileSync("src/styles/tokens.css", "utf8");
  const rule = (selector: string) => {
    const at = base.indexOf(`\n${selector} {`);
    expect(at, selector).toBeGreaterThanOrEqual(0);
    return base.slice(at, base.indexOf("}", at));
  };
  const keyframes = (name: string) =>
    new RegExp(`@keyframes ${name}\\s*\\{((?:[^{}]*\\{[^}]*\\})*)\\s*\\}`).exec(base)?.[1] ?? "";
  /** Every rule inside the reduced-motion blocks. */
  const reduced = () => {
    let found = "";
    const query = "@media (prefers-reduced-motion: reduce)";
    for (let at = base.indexOf(query); at >= 0; at = base.indexOf(query, at + 1)) {
      let depth = 0;
      let end = base.indexOf("{", at);
      do {
        if (base[end] === "{") depth++;
        else if (base[end] === "}") depth--;
        end++;
      } while (depth > 0);
      found += base.slice(at, end);
    }
    return found;
  };

  it("gives every state its generated picture", () => {
    for (const state of STEEL_STATES as readonly SteelState[])
      expect(rule(`.steel-layer[data-layer="${state}"]`)).toContain(
        `url("../assets/steel/${fileName(state)}")`,
      );
  });

  it("cross-fades the layers by opacity in 2 s", () => {
    expect(tokens).toMatch(/--steel-fade:\s*2000ms;/);
    expect(rule(".steel-layer")).toMatch(/opacity:\s*0;/);
    expect(rule(".steel-layer")).toMatch(/transition:\s*opacity var\(--steel-fade\)/);
    expect(rule('.steel-layer[data-on="true"]')).toMatch(/opacity:\s*1;/);
  });

  it("moves only opacity and transform", () => {
    for (const name of ["steel-pulse", "steel-glint"]) {
      const frames = keyframes(name);
      expect(frames, name).not.toBe("");
      const properties = [...frames.matchAll(/([\w-]+)\s*:/g)].map((match) => match[1]);
      for (const property of properties) expect(["opacity", "transform"]).toContain(property);
    }
    // The pulse and the glints stay in place: no shine travels across the card.
    expect(keyframes("steel-pulse")).not.toMatch(/translate/);
    expect(keyframes("steel-glint")).not.toMatch(/translate/);
    expect(rule(".steel-pulse")).toMatch(/animation:\s*steel-pulse var\(--steel-pulse\)/);
    expect(rule(".steel-glint")).toMatch(/animation:\s*steel-glint var\(--steel-glint\)/);
  });

  it("pauses when the window is minimised or hidden, not when it only loses the focus", () => {
    const paused = rule(
      ':root[data-hidden="true"] .steel-pulse,\n:root[data-hidden="true"] .steel-glint',
    );
    expect(paused).toMatch(/animation-play-state:\s*paused;/);
    expect(base).not.toMatch(/data-window="background"\][^{]*\.steel-/);
  });

  it("with reduced motion: no cross-fade, no glints, a still glow", () => {
    const rules = reduced();
    expect(rules).toMatch(
      /\.steel-layer\s*\{\s*transition-duration:\s*var\(--motion-instant\)\s*!important;\s*\}/,
    );
    expect(rules).toMatch(/\.steel-glints\s*\{\s*display:\s*none;\s*\}/);
  });

  it("keeps the card's text inside the part of the plate that stays dark", () => {
    expect(rule(".steel-card-body")).toMatch(
      new RegExp(`max-width:\\s*${Math.round(TEXT_ZONE * 100)}%;`),
    );
    // The colours the contrast test of the pictures counts with.
    expect(rule(".steel-card")).toMatch(/color:\s*var\(--text\);/);
  });
});
