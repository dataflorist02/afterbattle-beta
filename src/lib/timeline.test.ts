import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { battleTimeline, stateOdds } from "../test/fixtures";
import {
  BattleClock,
  MIN_STATE_BATTLES,
  PLAY_MS,
  TURN_SECONDS,
  momentAt,
  oddsAt,
} from "./timeline";

describe("a moment of a battle", () => {
  const timeline = battleTimeline();
  const at = (second: number) => {
    const { own, enemy, destroyed, lost, kills, ended } = momentAt(timeline, second);
    return [own, enemy, destroyed, lost, kills, ended];
  };

  it("begins with everyone alive", () => {
    expect(at(0)).toEqual([15, 15, 0, 0, 0, false]);
  });

  it("counts a tank from the second it was destroyed, not one before", () => {
    // Before 1:21 nobody fell; 1:21 is the first of the other team, 4:26 the player.
    expect(at(80)).toEqual([15, 15, 0, 0, 0, false]);
    expect(at(80.9)).toEqual([15, 15, 0, 0, 0, false]);
    expect(at(81)).toEqual([15, 14, 1, 0, 0, false]);
    expect(at(265)).toEqual([11, 7, 8, 4, 2, false]);
    expect(at(266)).toEqual([10, 7, 8, 5, 2, false]);
  });

  it("counts several destroyed in the same second together", () => {
    const together = battleTimeline({
      own: timeline.own.map((tank, index) => (index < 3 ? { ...tank, endSeconds: 100 } : tank)),
    });
    expect(momentAt(together, 99).own).toBe(15);
    expect(momentAt(together, 100).own).toBe(12);
  });

  it("ends with the survivors and the last tank of the lost side", () => {
    expect(at(429)).toEqual([4, 1, 14, 11, 2, false]);
    expect(at(430)).toEqual([4, 0, 15, 11, 2, true]);
    expect(at(999)).toEqual([4, 0, 15, 11, 2, true]);
  });

  it("does not say when the player destroyed the tanks it cannot name", () => {
    expect(momentAt(battleTimeline({ victimsKnown: false }), 300).kills).toBeNull();
  });
});

describe("the own battles from a moment", () => {
  it("finds the state of the moment", () => {
    const odds = stateOdds();
    expect(oddsAt(odds, { own: 15, enemy: 14 })?.winShare).toBe(61);
    expect(oddsAt(odds, { own: 10, enemy: 7 })?.battles).toBe(154);
  });

  it("has nothing before they are counted or for another battle", () => {
    expect(oddsAt(null, { own: 15, enemy: 15 })).toBeNull();
    expect(oddsAt(stateOdds(), { own: 1, enemy: 15 })).toBeNull();
  });

  it("asks for as many battles as the backend", () => {
    const rust = readFileSync("src-tauri/src/battle_timeline.rs", "utf8");
    expect(rust).toContain(`const ENOUGH_BATTLES: usize = ${MIN_STATE_BATTLES};`);
    expect(rust).toContain(`const TURNING_WINDOW_SECONDS: i64 = ${TURN_SECONDS};`);
  });
});

describe("the time that plays", () => {
  let hidden = false;
  beforeEach(() => {
    hidden = false;
    vi.useFakeTimers({
      toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance", "Date"],
    });
    vi.spyOn(document, "hidden", "get").mockImplementation(() => hidden);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });
  const visibility = (value: boolean) => {
    hidden = value;
    document.dispatchEvent(new Event("visibilitychange"));
  };

  it("stands at the end until it is asked to play", () => {
    const clock = new BattleClock(430);
    expect([clock.second, clock.phase]).toEqual([430, "end"]);
    vi.advanceTimersByTime(1_000);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("plays the whole battle in six seconds and stops at the end", () => {
    const clock = new BattleClock(430);
    const seen: number[] = [];
    clock.subscribe(() => seen.push(clock.second));
    clock.play();
    expect([clock.second, clock.phase]).toEqual([0, "playing"]);
    vi.advanceTimersByTime(PLAY_MS / 2);
    expect(clock.second).toBeGreaterThan(200);
    expect(clock.second).toBeLessThan(220);
    vi.advanceTimersByTime(PLAY_MS / 2 + 100);
    expect([clock.second, clock.phase]).toEqual([430, "end"]);
    expect(seen).toEqual([...seen].sort((a, b) => a - b));
    expect(vi.getTimerCount()).toBe(0);
  });

  it("stops on a whole second and goes on from there", () => {
    const clock = new BattleClock(430, 0);
    expect(clock.phase).toBe("start");
    clock.toggle();
    vi.advanceTimersByTime(1_000);
    clock.toggle();
    expect(clock.phase).toBe("paused");
    expect(Number.isInteger(clock.second)).toBe(true);
    const stopped = clock.second;
    vi.advanceTimersByTime(1_000);
    expect(clock.second).toBe(stopped);
    expect(vi.getTimerCount()).toBe(0);
    clock.toggle();
    vi.advanceTimersByTime(500);
    expect(clock.second).toBeGreaterThan(stopped);
    clock.pause();
  });

  it("is taken over by a touch: whole seconds inside the battle", () => {
    const clock = new BattleClock(430);
    clock.play();
    vi.advanceTimersByTime(500);
    clock.seek(100.6);
    expect([clock.second, clock.phase]).toEqual([101, "paused"]);
    vi.advanceTimersByTime(500);
    expect(clock.second).toBe(101);
    clock.seek(-5);
    expect([clock.second, clock.phase]).toEqual([0, "start"]);
    clock.seek(900);
    expect([clock.second, clock.phase]).toEqual([430, "end"]);
  });

  it("tells nobody when nothing changed", () => {
    const clock = new BattleClock(430, 100);
    const listener = vi.fn();
    const stop = clock.subscribe(listener);
    clock.seek(100.2);
    clock.pause();
    expect(listener).not.toHaveBeenCalled();
    clock.seek(101);
    expect(listener).toHaveBeenCalledTimes(1);
    stop();
    clock.seek(102);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("stands while the window is hidden and does not jump when it comes back", () => {
    const clock = new BattleClock(430);
    clock.subscribe(() => undefined);
    clock.play();
    vi.advanceTimersByTime(1_000);
    visibility(true);
    const before = clock.second;
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(60_000);
    expect(clock.second).toBe(before);
    expect(clock.phase).toBe("playing");
    visibility(false);
    vi.advanceTimersByTime(200);
    expect(clock.second).toBeGreaterThan(before);
    expect(clock.second).toBeLessThan(before + 30);
    clock.pause();
  });

  it("leaves no loop behind when the screen goes away", () => {
    const clock = new BattleClock(430);
    const stop = clock.subscribe(() => undefined);
    clock.play();
    vi.advanceTimersByTime(100);
    stop();
    vi.advanceTimersByTime(100);
    expect(vi.getTimerCount()).toBe(0);
    visibility(true);
    visibility(false);
    expect(vi.getTimerCount()).toBe(0);
  });
});
