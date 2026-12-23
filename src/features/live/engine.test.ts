import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import shader from "./shader.frag?raw";
import {
  LIVE_FRAME_MS,
  LIVE_FRAME_MS_BACKGROUND,
  LIVE_HEIGHT,
  LIVE_START_SECONDS,
  LiveLoop,
  bufferSize,
  textEdge,
  type LivePicture,
} from "./engine";

describe("the live background's shader (spec 38, 2B)", () => {
  it("is the author's, moved without a change", () => {
    expect(shader.trim()).toBe(readFileSync("docs/mockups/1-1/tlo-sesji.frag", "utf8").trim());
  });

  it("is drawn in half of the CSS size, whatever the pixel ratio", () => {
    vi.stubGlobal("devicePixelRatio", 2);
    expect(LIVE_HEIGHT).toBe(600);
    expect(bufferSize(1344)).toEqual({ width: 672, height: 300 });
    expect(bufferSize(0)).toEqual({ width: 1, height: 300 });
    vi.unstubAllGlobals();
  });
});

describe("where the text ends (uText)", () => {
  // The Session screen of the mockup: page padding 48 px (32 below 1100), four figures.
  const rows = (padding: number) => [
    { right: padding + 420, meta: false },
    { right: padding + 610, meta: false },
    { right: padding + 640, meta: true },
  ];
  it.each([
    [960, 864, 32],
    [1240, 1144, 48],
    [1440, 1344, 48],
    [1920, 1824, 48],
    [2560, 2464, 48],
  ])("window %i px: the widest row of numbers, kept in 0.3–0.8", (_window, width, padding) => {
    const expected = Math.min(0.8, Math.max(0.3, (padding + 610) / width));
    expect(textEdge(rows(padding), width)).toBeCloseTo(expected, 5);
  });

  it("counts the title's facts less 12% of the width", () => {
    expect(textEdge([{ right: 900, meta: true }], 1000)).toBeCloseTo(0.78);
    expect(textEdge([{ right: 700, meta: false }], 1000)).toBeCloseTo(0.7);
  });

  it("stays in 0.3–0.8 without rows, with a full row and without a width", () => {
    expect(textEdge([], 1000)).toBe(0.3);
    expect(textEdge([{ right: 990, meta: false }], 1000)).toBe(0.8);
    expect(textEdge([{ right: 100, meta: false }], 0)).toBe(0.3);
  });
});

describe("the loop", () => {
  let picture: LivePicture & { draw: Mock<LivePicture["draw"]> };
  const start = (over: Partial<ConstructorParameters<typeof LiveLoop>[1]> = {}) =>
    new LiveLoop(picture, {
      visible: true,
      inView: true,
      focused: true,
      off: false,
      reduced: false,
      ...over,
    });
  const frames = (ms: number) => {
    picture.draw.mockClear();
    vi.advanceTimersByTime(ms);
    return picture.draw.mock.calls.length;
  };

  beforeEach(() => {
    vi.useFakeTimers();
    picture = { draw: vi.fn<LivePicture["draw"]>(), resize: vi.fn(), dispose: vi.fn() };
  });
  afterEach(() => vi.useRealTimers());

  it("draws 30 frames a second with the focus and 15 without it", () => {
    expect(Math.round(1000 / LIVE_FRAME_MS)).toBe(30);
    expect(Math.round(1000 / LIVE_FRAME_MS_BACKGROUND)).toBe(15);
    const loop = start();
    const front = frames(10_000);
    expect(front).toBeGreaterThanOrEqual(298);
    expect(front).toBeLessThanOrEqual(302);
    loop.set({ focused: false });
    const back = frames(10_000);
    expect(back).toBeGreaterThanOrEqual(148);
    expect(back).toBeLessThanOrEqual(152);
    loop.dispose();
  });

  it.each([["visible"], ["inView"], ["off"]] as const)(
    "draws nothing and keeps no timer when %s says so, and goes on after",
    (name) => {
      const loop = start();
      frames(500);
      loop.set({ [name]: name === "off" });
      expect(frames(5_000)).toBe(0);
      expect(vi.getTimerCount()).toBe(0);
      loop.set({ [name]: name !== "off" });
      expect(frames(1_000)).toBeGreaterThan(20);
      loop.dispose();
    },
  );

  it("draws one frame with reduced motion, and one more for a new temperature or size", () => {
    const loop = start({ reduced: true });
    expect(picture.draw).toHaveBeenCalledTimes(1);
    expect(frames(5_000)).toBe(0);
    loop.warmTo(0.8);
    expect(picture.draw).toHaveBeenCalledTimes(1);
    expect(picture.draw.mock.calls[0][0]).toMatchObject({ temperature: 0.8 });
    loop.resize(1200, 0.5);
    expect(picture.draw).toHaveBeenCalledTimes(2);
    expect(vi.getTimerCount()).toBe(0);
    loop.dispose();
  });

  it("goes to a new temperature in about 2 s, never at once", () => {
    const loop = start();
    loop.warmTo(1);
    frames(200);
    expect(picture.draw.mock.lastCall![0].temperature).toBeLessThan(0.4);
    frames(1_800);
    expect(picture.draw.mock.lastCall![0].temperature).toBeGreaterThan(0.93);
    loop.dispose();
  });

  it("starts at its first temperature and at 590 s", () => {
    const loop = start();
    loop.warmTo(-0.6, true);
    frames(40);
    const first = picture.draw.mock.calls[0][0];
    expect(first.temperature).toBeCloseTo(-0.6);
    expect(first.time).toBeGreaterThanOrEqual(LIVE_START_SECONDS);
    expect(first.time).toBeLessThan(LIVE_START_SECONDS + 1);
    loop.dispose();
  });

  it("flows up to six times faster after a new battle and calms down in about 2 s", () => {
    const loop = start();
    const flow = (ms: number) => {
      const before = loop.time;
      vi.advanceTimersByTime(ms);
      return (loop.time - before) / (ms / 1000);
    };
    expect(flow(1_000)).toBeCloseTo(1, 1);
    loop.push();
    const fast = flow(100);
    expect(fast).toBeGreaterThan(5);
    expect(fast).toBeLessThanOrEqual(6);
    flow(2_400);
    expect(flow(500)).toBeLessThan(1.4);
    loop.dispose();
  });

  it("does not jump ahead by the time it stood still", () => {
    const loop = start();
    frames(500);
    const before = loop.time;
    loop.set({ visible: false });
    vi.advanceTimersByTime(60_000);
    loop.set({ visible: true });
    vi.advanceTimersByTime(100);
    expect(loop.time - before).toBeLessThan(0.3);
    loop.dispose();
  });

  it("leaves nothing behind", () => {
    const loop = start();
    loop.dispose();
    expect(vi.getTimerCount()).toBe(0);
    expect(picture.dispose).toHaveBeenCalledTimes(1);
    loop.warmTo(1);
    loop.set({ focused: false });
    expect(vi.getTimerCount()).toBe(0);
  });
});
