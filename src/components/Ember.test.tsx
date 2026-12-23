import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useWindowBackground } from "./Ember";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  delete document.documentElement.dataset.window;
});

describe("the window in the background (spec 33 §1: nothing during a battle)", () => {
  it("marks the page while the window has no focus or is hidden, and clears it on return", () => {
    renderHook(() => useWindowBackground());
    expect(document.documentElement.dataset.window).toBeUndefined();
    act(() => {
      window.dispatchEvent(new Event("blur"));
    });
    expect(document.documentElement.dataset.window).toBe("background");
    act(() => {
      window.dispatchEvent(new Event("focus"));
    });
    expect(document.documentElement.dataset.window).toBeUndefined();
    const hidden = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(document.documentElement.dataset.window).toBe("background");
    hidden.mockReturnValue("visible");
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(document.documentElement.dataset.window).toBeUndefined();
  });

  it("stops listening when the app goes away", () => {
    const { unmount } = renderHook(() => useWindowBackground());
    unmount();
    window.dispatchEvent(new Event("blur"));
    expect(document.documentElement.dataset.window).toBeUndefined();
  });
});
