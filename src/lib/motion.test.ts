import { describe, expect, it } from "vitest";
import { countValue, newBattleIds } from "./motion";

const seen = (sessionId: string, battleIds: string[]) => ({ sessionId, battleIds });

describe("motion rules (E5-flare §7a)", () => {
  it("finds new battles only in the running session it has already seen", () => {
    const before = seen("s1", ["a", "b"]);
    const after = seen("s1", ["a", "b", "c"]);
    expect(newBattleIds(before, after, true)).toEqual(["c"]);
    expect(newBattleIds(null, after, true)).toEqual([]);
    expect(newBattleIds(before, before, true)).toEqual([]);
    expect(newBattleIds(before, after, false)).toEqual([]);
    expect(newBattleIds(seen("s0", ["a"]), after, true)).toEqual([]);
  });

  it("eases the count from the old to the new value and ends exactly on it", () => {
    expect(countValue(1_000, 2_000, 0, 600)).toBe(1_000);
    expect(countValue(1_000, 2_000, 300, 600)).toBeGreaterThan(1_500);
    expect(countValue(1_000, 2_000, 600, 600)).toBe(2_000);
    expect(countValue(1_000, 2_000, 9_999, 600)).toBe(2_000);
    expect(countValue(1_000, 2_000, 10, 0)).toBe(2_000);
  });
});
