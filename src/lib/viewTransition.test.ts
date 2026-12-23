/** Spec 38, 4C: a clicked number (and a plate) goes to its place on the next screen, and back. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeTransitions, reduceMotion, type FakeTransitions } from "../test/transitions";
import { ARRIVAL_MS, settleTravel, travel } from "./viewTransition";

let fake: FakeTransitions;
const add = (id: string, parent: Element = document.body) => {
  const element = document.createElement("span");
  element.id = id;
  parent.append(element);
  return element;
};
const byId = (id: string) => document.getElementById(id);

beforeEach(() => {
  vi.useFakeTimers();
  reduceMotion(false);
  fake = fakeTransitions();
});
afterEach(() => {
  settleTravel();
  fake.restore();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  document.body.innerHTML = "";
});

/** The list's number gives way to the screen's number. */
const open = (extra: Partial<Parameters<typeof travel>[0]> = {}) => {
  const update = vi.fn(() => {
    byId("small")?.remove();
    add("large");
  });
  travel({
    from: { number: byId("small") },
    update,
    to: () => ({ number: byId("large") }),
    ...extra,
  });
  return update;
};

describe("a number that travels", () => {
  it("gives its name to the number of the next screen, one element at a time", async () => {
    add("small");
    const update = open();
    expect(fake.named()).toEqual([["liczba", "small"]]);
    expect(update).not.toHaveBeenCalled();
    expect(document.documentElement.dataset.travel).toBe("there");
    await fake.update();
    expect(update).toHaveBeenCalledTimes(1);
    expect(fake.named()).toEqual([["liczba", "large"]]);
    await fake.finish();
    expect(fake.named()).toEqual([]);
    expect(document.documentElement.dataset.travel).toBeUndefined();
    expect(fake.skipped()).toBe(false);
  });

  it("takes the plate along, and says when it goes back", async () => {
    add("small");
    add("tile");
    open({
      from: { number: byId("small"), plate: byId("tile") },
      update: () => {
        byId("small")?.remove();
        byId("tile")?.remove();
        add("large");
        add("plate");
      },
      to: () => ({ number: byId("large"), plate: byId("plate") }),
      back: true,
    });
    expect(fake.named()).toEqual([
      ["liczba", "small"],
      ["plyta", "tile"],
    ]);
    expect(document.documentElement.dataset.travel).toBe("back");
    await fake.update();
    expect(fake.named()).toEqual([
      ["liczba", "large"],
      ["plyta", "plate"],
    ]);
  });

  it("does not let the target's plate appear alone when the source had none", async () => {
    add("small");
    add("plate");
    open({ to: () => ({ number: byId("large"), plate: byId("plate") }) });
    await fake.update();
    expect(fake.named()).toEqual([["liczba", "large"]]);
  });

  it("waits for the number of a screen that loads, but only a moment", async () => {
    add("small");
    open({
      update: () => {
        byId("small")?.remove();
        setTimeout(() => add("large"), 60);
      },
    });
    await fake.update();
    expect(fake.named()).toEqual([]);
    await vi.advanceTimersByTimeAsync(60);
    expect(fake.named()).toEqual([["liczba", "large"]]);
  });

  it("goes on without the number when it does not come", async () => {
    add("small");
    open({ update: () => byId("small")?.remove() });
    await fake.update();
    await vi.advanceTimersByTimeAsync(ARRIVAL_MS - 1);
    expect(fake.skipped()).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(fake.skipped()).toBe(true);
    await fake.finish();
    expect(document.documentElement.dataset.travel).toBeUndefined();
  });
});

describe("the way back", () => {
  it("waits for nothing: a list without the number stands at once", async () => {
    add("small");
    open({ update: () => byId("small")?.remove(), back: true });
    await fake.update();
    expect(fake.skipped()).toBe(true);
  });
});

describe("no transition", () => {
  const straight = (update: ReturnType<typeof open>) => {
    expect(update).toHaveBeenCalledTimes(1);
    expect(fake.start).not.toHaveBeenCalled();
    expect(fake.named()).toEqual([]);
  };

  it("without the API", () => {
    fake.restore();
    add("small");
    straight(open());
  });

  it("with reduced motion", () => {
    reduceMotion(true);
    add("small");
    straight(open());
  });

  it("without a number to start from", () => {
    straight(open());
  });

  it("from a number outside the window", () => {
    fake.outside.add(add("small").id);
    straight(open());
  });

  it("to a number outside the window: the new screen stands at once", async () => {
    add("small");
    fake.outside.add("large");
    const update = open();
    await fake.update();
    expect(update).toHaveBeenCalledTimes(1);
    expect(fake.named()).toEqual([]);
    expect(fake.skipped()).toBe(true);
  });

  it("leaves a plate outside the window where it is", async () => {
    add("small");
    add("tile");
    fake.outside.add("tile");
    open({ from: { number: byId("small"), plate: byId("tile") } });
    expect(fake.named()).toEqual([["liczba", "small"]]);
  });
});

describe("a transition that is interrupted", () => {
  it("does both navigations, in order, when the second comes before the first is on screen", async () => {
    add("small");
    const order: string[] = [];
    open({ update: () => order.push("first") });
    travel({
      from: { number: add("second") },
      update: () => order.push("second"),
      to: () => ({ number: byId("second") }),
    });
    expect(order).toEqual(["first"]);
    expect(fake.skipped(0)).toBe(true);
    expect(fake.named()).toEqual([["liczba", "second"]]);
    // The browser still calls the update of a skipped transition.
    await fake.update(0);
    expect(order).toEqual(["first"]);
    expect(fake.named()).toEqual([["liczba", "second"]]);
    await fake.finish(0);
    expect(document.documentElement.dataset.travel).toBe("there");
    await fake.update(1);
    expect(order).toEqual(["first", "second"]);
    await fake.finish(1);
    expect(fake.named()).toEqual([]);
  });

  it("is skipped by a plain navigation while it runs", async () => {
    add("small");
    const update = open();
    await fake.update();
    settleTravel();
    expect(fake.skipped()).toBe(true);
    expect(fake.named()).toEqual([]);
    expect(document.documentElement.dataset.travel).toBeUndefined();
    expect(update).toHaveBeenCalledTimes(1);
  });

  it("takes the names off after an error of the update", async () => {
    add("small");
    open({
      update: () => {
        throw new Error("render");
      },
    });
    await expect(fake.update()).rejects.toThrow("render");
    await fake.fail();
    expect(fake.named()).toEqual([]);
    expect(document.documentElement.dataset.travel).toBeUndefined();
  });

  it("takes the names off when the browser refuses to start", () => {
    add("small");
    fake.start.mockImplementationOnce(() => {
      throw new Error("no");
    });
    const update = open();
    expect(update).toHaveBeenCalledTimes(1);
    expect(fake.named()).toEqual([]);
    expect(document.documentElement.dataset.travel).toBeUndefined();
  });
});
