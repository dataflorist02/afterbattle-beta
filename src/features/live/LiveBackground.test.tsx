import { StrictMode } from "react";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { heatOf } from "../../lib/ember";
import { fakeGl } from "../../test/gl";
import { liveDiagnostics, resetLiveDiagnostics } from "./diagnostics";
import { LiveBackground } from "./LiveBackground";
import { LiveContext, LiveStore } from "./store";

let gl: ReturnType<typeof fakeGl>;
let store: LiveStore;
const show = (off = false) => (
  <StrictMode>
    <LiveContext.Provider value={store}>
      <LiveBackground off={off} />
    </LiveContext.Provider>
  </StrictMode>
);
const drawn = (ms = 1_000) => {
  const before = gl.calls.draws;
  act(() => {
    vi.advanceTimersByTime(ms);
  });
  return gl.calls.draws - before;
};
const visibility = (value: string) => {
  Object.defineProperty(document, "visibilityState", { value, configurable: true });
  fireEvent(document, new Event("visibilitychange"));
};
const reduceMotion = () =>
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("reduce"),
    addEventListener() {},
    removeEventListener() {},
  }));

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(document, "hasFocus").mockReturnValue(true);
  gl = fakeGl();
  store = new LiveStore();
  resetLiveDiagnostics();
});
afterEach(() => {
  cleanup();
  gl.restore();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  visibility("visible");
});

describe("the live background in the window (spec 38, 2B)", () => {
  it("is one canvas hidden from readers, drawn with one context", () => {
    const { container } = render(show());
    expect(container.querySelectorAll("canvas")).toHaveLength(1);
    expect(container.querySelector(".live")).toHaveAttribute("aria-hidden", "true");
    expect(drawn()).toBeGreaterThan(25);
    expect(gl.calls.contexts).toBe(1);
    expect(liveDiagnostics()).toEqual({ path: "webgl2", reason: null });
  });

  it("stops while the window is hidden and in Settings, and draws half without the focus", () => {
    const { rerender } = render(show());
    visibility("hidden");
    expect(drawn(5_000)).toBe(0);
    visibility("visible");
    expect(drawn()).toBeGreaterThan(25);
    fireEvent(window, new Event("blur"));
    expect(drawn(2_000)).toBeLessThanOrEqual(31);
    fireEvent(window, new Event("focus"));
    expect(drawn()).toBeGreaterThan(25);
    rerender(show(true));
    expect(drawn(5_000)).toBe(0);
    rerender(show(false));
    expect(drawn()).toBeGreaterThan(25);
  });

  it("stands still with reduced motion: one frame for each temperature", () => {
    reduceMotion();
    render(show());
    expect(gl.calls.draws).toBeGreaterThan(0);
    expect(drawn(5_000)).toBe(0);
    const before = gl.calls.draws;
    act(() => store.show({ heat: heatOf(30), share: "screen" }));
    expect(gl.calls.draws).toBe(before + 1);
    expect(liveDiagnostics()).toEqual({ path: "webgl2", reason: "reduced_motion" });
  });

  it("puts the picture of the temperature in its place after a lost context", () => {
    const { container } = render(show());
    act(() => store.show({ heat: heatOf(-18), share: "screen" }));
    act(() => {
      container.querySelector("canvas")!.dispatchEvent(new Event("webglcontextlost"));
    });
    expect(container.querySelector("canvas")).toBeNull();
    const shown = () =>
      [...container.querySelectorAll<HTMLElement>("img[data-on]")].map((img) => img.dataset.state);
    expect(shown()).toEqual(["frosted"]);
    act(() => store.show({ heat: heatOf(31), share: "running" }));
    expect(shown()).toEqual(["glowing"]);
    // History has no temperature of its own.
    act(() => store.show({ heat: heatOf(31), share: "none" }));
    expect(shown()).toEqual(["clean"]);
    expect(drawn(5_000)).toBe(0);
    expect(liveDiagnostics()).toEqual({ path: "still", reason: "context_lost" });
  });

  it("refuses a software renderer like the plate does", () => {
    gl.restore();
    gl = fakeGl("Google SwiftShader");
    const { container } = render(show());
    expect(container.querySelector("canvas")).toBeNull();
    expect(container.querySelector("img[data-on]")).toHaveAttribute("data-state", "clean");
    expect(liveDiagnostics()).toEqual({ path: "still", reason: "no_webgl2" });
  });
});
