import { afterEach, describe, expect, it, vi } from "vitest";
import { PLATE_WAIT_MS, SHARED_PLATE, openPlateWithTransition } from "./viewTransition";

// Spec 35 D20: the plate of History turns into the plate of Session (View Transitions API).
function reduceMotion(reduce: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: reduce && query.includes("reduce"),
    media: query,
    addEventListener() {},
    removeEventListener() {},
  }));
}

/** A stand-in for document.startViewTransition that runs the update like the browser does. */
function fakeTransitions() {
  const names: string[] = [];
  let update: (() => Promise<void> | void) | null = null;
  const start = vi.fn((callback: () => Promise<void> | void) => {
    update = callback;
    names.push(source.style.viewTransitionName);
    return {
      finished: Promise.resolve(),
      ready: Promise.resolve(),
      updateCallbackDone: Promise.resolve(),
    };
  });
  Object.defineProperty(document, "startViewTransition", { value: start, configurable: true });
  return { start, names, run: () => update!() };
}

const source = document.createElement("button");

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  delete (document as { startViewTransition?: unknown }).startViewTransition;
  document.body.innerHTML = "";
  source.style.viewTransitionName = "";
});

describe("the shared plate transition (spec 35 D20)", () => {
  it("opens the session directly without the API", () => {
    reduceMotion(false);
    const navigate = vi.fn();
    expect(openPlateWithTransition(source, navigate)).toBe(false);
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(source.style.viewTransitionName).toBe("");
  });

  it("opens the session directly with reduced motion", () => {
    reduceMotion(true);
    const { start } = fakeTransitions();
    const navigate = vi.fn();
    expect(openPlateWithTransition(source, navigate)).toBe(false);
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(start).not.toHaveBeenCalled();
  });

  it("names the clicked plate, opens the session inside the transition and waits for its plate", async () => {
    reduceMotion(false);
    const { start, names, run } = fakeTransitions();
    vi.useFakeTimers();
    const navigate = vi.fn(() => {
      const card = document.createElement("div");
      card.className = "damast-card";
      document.body.append(card);
      setTimeout(() => {
        const plate = document.createElement("div");
        plate.className = "damast-plate";
        card.append(plate);
      }, 50);
    });
    expect(openPlateWithTransition(source, navigate)).toBe(true);
    expect(start).toHaveBeenCalledTimes(1);
    expect(names).toEqual([SHARED_PLATE]);
    expect(navigate).not.toHaveBeenCalled();
    const done = run();
    expect(navigate).toHaveBeenCalledTimes(1);
    // The old plate gives its name up; the new one carries it from the style sheet.
    expect(source.style.viewTransitionName).toBe("");
    let settled = false;
    void Promise.resolve(done).then(() => (settled = true));
    // Fake timers: the plate comes after 50 ms, whatever the load of the machine.
    await vi.advanceTimersByTimeAsync(49);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(2);
    expect(settled).toBe(true);
  });

  it("never holds the screen longer than a moment when the plate is late", async () => {
    reduceMotion(false);
    const { run } = fakeTransitions();
    vi.useFakeTimers();
    openPlateWithTransition(source, () => {});
    let settled = false;
    void Promise.resolve(run()).then(() => (settled = true));
    await vi.advanceTimersByTimeAsync(PLATE_WAIT_MS - 1);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(2);
    expect(settled).toBe(true);
  });
});
