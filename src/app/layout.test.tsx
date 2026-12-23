/** The window of 1.1 (spec 38, 2A and 2B): one background under every screen, a bar over it. */
import { readFileSync } from "node:fs";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LiveLoop } from "../features/live/engine";
import { LanguageProvider } from "../i18n/language";
import { answer, emit, mockApi, resetBackend } from "../test/backend";
import * as fx from "../test/fixtures";
import { fakeGl } from "../test/gl";

vi.mock("../api", async (original) => mockApi(await original<{ api: object }>()));
const { App } = await import("./App");

const css = readFileSync("src/styles/layout.css", "utf8");
const base = readFileSync("src/styles/base.css", "utf8");
const tokens = readFileSync("src/styles/tokens.css", "utf8");

let gl: ReturnType<typeof fakeGl>;
const flush = async () => {
  for (let index = 0; index < 10; index++) await act(async () => Promise.resolve());
};
const open = async () => {
  const view = render(
    <LanguageProvider initial="pl">
      <App />
    </LanguageProvider>,
  );
  await flush();
  return view;
};
const go = async (name: string) => {
  fireEvent.click(screen.getByRole("button", { name }));
  await flush();
};

beforeEach(() => {
  resetBackend();
  gl = fakeGl();
});
afterEach(() => {
  cleanup();
  gl.restore();
  vi.restoreAllMocks();
  window.scrollY = 0;
});

describe("the live background in the shell", () => {
  it("is one canvas with one context after ten changes of the screen", async () => {
    const { container } = await open();
    const canvas = container.querySelector(".workspace > .live > canvas");
    expect(canvas).not.toBeNull();
    for (const name of ["Przegląd", "Czołgi", "Cele", "Historia", "Sesja"].flatMap((n) => [n, n]))
      await go(name);
    expect(container.querySelectorAll(".live canvas")).toHaveLength(1);
    expect(container.querySelector(".live canvas")).toBe(canvas);
    expect(gl.canvases.filter((item) => item.closest(".live"))).toEqual([canvas]);
    expect(container.querySelector(".workspace")!.firstElementChild).toHaveClass("live");
  });

  it("goes out in Settings and comes back", async () => {
    const { container } = await open();
    await go("Ustawienia");
    expect(container.querySelector(".live")).toHaveAttribute("data-off", "true");
    await go("Historia");
    expect(container.querySelector(".live")).not.toHaveAttribute("data-off");
  });

  it("flows faster for a new battle of the running session, on any screen, and only then", async () => {
    const push = vi.spyOn(LiveLoop.prototype, "push");
    await open();
    await go("Historia");
    emit({ name: "data-changed" });
    await flush();
    expect(push).not.toHaveBeenCalled();
    const before = fx.snapshot();
    answer(
      "snapshot",
      fx.snapshot({
        activeSession: {
          ...before.activeSession!,
          battleCount: before.activeSession!.battleCount + 1,
        },
      }),
    );
    emit({ name: "data-changed" });
    await flush();
    expect(push).toHaveBeenCalledTimes(1);
  });
});

describe("the title bar over the background", () => {
  it("has no ground of its own until the page is scrolled by more than 12 px", async () => {
    await open();
    const bar = screen.getByRole("banner");
    expect(bar).not.toHaveAttribute("data-solid");
    window.scrollY = 13;
    fireEvent.scroll(window);
    expect(bar).toHaveAttribute("data-solid", "true");
    window.scrollY = 12;
    fireEvent.scroll(window);
    expect(bar).not.toHaveAttribute("data-solid");
  });
});

describe("one scale of sizes (spec 38, 2A)", () => {
  const plain = (source: string) => source.replace(/\/\*[\s\S]*?\*\//g, "");

  it("names 13, 15, 18, 30, 44, 52, 164 and 280, with 128 and 190 for a narrow window", () => {
    const scale = [...tokens.matchAll(/--type-[\w-]+:\s*(\d+)px;/g)].map((match) => +match[1]);
    expect(scale).toEqual([13, 15, 18, 30, 44, 52, 164, 280, 128, 190]);
  });

  it("is the only source of sizes in the style sheets", () => {
    for (const source of [base, css])
      for (const [, value] of plain(source).matchAll(/font-size:\s*([^;]+);/g))
        expect(value).toMatch(/^var\(--type-[\w-]+\)$/);
    expect(plain(tokens)).not.toMatch(/--size-/);
  });

  it("moves only opacity and transform, and nothing with reduced motion", () => {
    const text = plain(css);
    for (const [, body] of text.matchAll(/@keyframes [\w-]+\s*\{((?:[^{}]*\{[^}]*\})*)\s*\}/g))
      for (const [, property] of body.matchAll(/([a-z-]+)\s*:/g))
        expect(property).toMatch(/^(transform|opacity)$/);
    // One exception, older than this layout (spec 35 D18): the entries of "Jak to działa" open in
    // height.
    const moving = [...text.matchAll(/([^{}]+)\{[^{}]*transition:\s*([^;]+);/g)].filter(
      ([, , value]) => value !== "none",
    );
    for (const [, selector, value] of moving)
      for (const part of value.split(/,(?![^(]*\))/))
        expect(part.trim(), selector).toMatch(
          selector.trim() === ".how-body" ? /^grid-template-rows\s/ : /^(opacity|transform)\s/,
        );
    const reduced = text.slice(text.lastIndexOf("@media (prefers-reduced-motion: reduce)"));
    for (const selector of [".live", ".live img", ".screen-enter > *", ".battle-new", ".how-body"])
      expect(reduced).toContain(selector);
    expect(text).not.toMatch(/letter-spacing|text-transform/);
  });
});
