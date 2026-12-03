import { act, cleanup, render, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EmberBreath, useWindowBackground } from "./Ember";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  delete document.documentElement.dataset.window;
});

describe("the breath of the hot spot", () => {
  it("is a layer hidden from readers", () => {
    const { container } = render(<EmberBreath />);
    expect(container.firstChild).toHaveClass("ember-breath");
    expect(container.firstChild).toHaveAttribute("aria-hidden", "true");
  });

  it("carries the number's text for a glow of its shape (author, 22.11)", () => {
    const { container } = render(<EmberBreath text="3 550" />);
    expect(container.firstChild).toHaveAttribute("data-text", "3 550");
    expect(container.firstChild).toHaveTextContent("");
  });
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
