/**
 * The View Transitions API for tests: `startViewTransition` as the browser runs it, step by step
 * (the old picture at once, `update` = its callback, `finish` = the end), and boxes for elements,
 * which jsdom does not lay out. No name may ever be on two elements: every step checks it.
 */
import { act } from "@testing-library/react";
import { vi } from "vitest";

interface Run {
  callback: () => Promise<void> | void;
  skipped: boolean;
  end: () => void;
  fail: (error: Error) => void;
}

export type FakeTransitions = ReturnType<typeof fakeTransitions>;

export function reduceMotion(reduce: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: reduce && query.includes("reduce"),
    media: query,
    addEventListener() {},
    removeEventListener() {},
  }));
}

export function fakeTransitions() {
  const runs: Run[] = [];
  /** Ids (or numbers' texts) of elements outside the window. */
  const outside = new Set<string>();
  const named = () => {
    const found = [...document.querySelectorAll<HTMLElement>("*")]
      .filter((element) => element.style.viewTransitionName)
      .map((element): [string, string] => [
        element.style.viewTransitionName,
        element.id || (element.textContent ?? "").replace(/\s/gu, " "),
      ]);
    if (new Set(found.map(([name]) => name)).size !== found.length)
      throw new Error(`a name on two elements: ${JSON.stringify(found)}`);
    return found;
  };
  const start = vi.fn((callback: Run["callback"]) => {
    named();
    let end = () => {};
    let fail: Run["fail"] = () => {};
    const finished = new Promise<void>((resolve, reject) => {
      end = resolve;
      fail = reject;
    });
    const run: Run = { callback, skipped: false, end, fail };
    runs.push(run);
    return {
      finished,
      ready: Promise.resolve(),
      updateCallbackDone: Promise.resolve(),
      skipTransition: () => void (run.skipped = true),
    };
  });
  Object.defineProperty(document, "startViewTransition", { value: start, configurable: true });
  const box = vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (
    this: Element,
  ) {
    const hidden = this.closest<HTMLElement>('[style*="display: none"]');
    const away = outside.has(this.id) || outside.has((this.textContent ?? "").replace(/\s/gu, " "));
    return hidden ? new DOMRect() : new DOMRect(10, away ? -500 : 10, 40, 20);
  });
  const last = (index = runs.length - 1) => runs[index];
  return {
    start,
    outside,
    named,
    skipped: (index?: number) => last(index).skipped,
    /** The browser is ready for the new screen: runs the callback up to its first wait. */
    async update(index?: number) {
      let failure: unknown;
      await act(async () => {
        Promise.resolve()
          .then(() => last(index).callback())
          .catch((error: unknown) => (failure = error));
        for (let step = 0; step < 12; step++) await Promise.resolve();
      });
      named();
      if (failure) throw failure;
    },
    async finish(index?: number) {
      last(index).end();
      await act(async () => Promise.resolve());
      named();
    },
    async fail(index?: number) {
      last(index).fail(new Error("update"));
      await act(async () => Promise.resolve());
    },
    restore() {
      delete (document as { startViewTransition?: unknown }).startViewTransition;
      box.mockRestore();
    },
  };
}
