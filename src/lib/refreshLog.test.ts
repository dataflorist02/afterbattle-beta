import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { useAsync } from "../hooks/useAsync";
import {
  REFRESHES_KEPT,
  beginRefreshQuery,
  noteDataChanged,
  noteSnapshot,
  recentRefreshes,
  resetRefreshLog,
} from "./refreshLog";

beforeEach(resetRefreshLog);

describe("refresh log (spec 36 A2): from data-changed to the refreshed view", () => {
  it("times the snapshot and the last query of the refresh from the event", () => {
    noteDataChanged(1_000);
    noteSnapshot(1_040);
    const first = beginRefreshQuery();
    const second = beginRefreshQuery();
    first(1_090);
    expect(recentRefreshes()).toEqual([{ snapshotMs: 40, viewMs: null }]);
    second(1_150);
    expect(recentRefreshes()).toEqual([{ snapshotMs: 40, viewMs: 150 }]);
  });

  it("counts a refresh without queries as shown with its snapshot", () => {
    noteDataChanged(500);
    noteSnapshot(530);
    expect(recentRefreshes()).toEqual([{ snapshotMs: 30, viewMs: null }]);
  });

  it("keeps the last five, the newest first, and ignores what no event started", () => {
    noteSnapshot(10);
    beginRefreshQuery()(20);
    expect(recentRefreshes()).toEqual([]);
    for (let index = 0; index < 7; index++) {
      noteDataChanged(index * 1_000);
      noteSnapshot(index * 1_000 + index);
    }
    const kept = recentRefreshes();
    expect(kept).toHaveLength(REFRESHES_KEPT);
    expect(kept.map((entry) => entry.snapshotMs)).toEqual([6, 5, 4, 3, 2]);
  });

  it("keeps the first snapshot time when the snapshot is noted again", () => {
    noteDataChanged(0);
    noteSnapshot(25);
    noteSnapshot(90);
    expect(recentRefreshes()[0].snapshotMs).toBe(25);
  });

  it("is fed by useAsync: a reload for a new data version counts, the first load does not", async () => {
    let resolve: (value: string) => void = () => undefined;
    const load = () => new Promise<string>((done) => (resolve = done));
    const { rerender } = renderHook(({ version }) => useAsync(load, [], { refreshKey: version }), {
      initialProps: { version: 1 },
    });
    await act(async () => resolve("one"));
    expect(recentRefreshes()).toEqual([]);
    noteDataChanged(performance.now());
    noteSnapshot(performance.now());
    rerender({ version: 2 });
    expect(recentRefreshes()[0].viewMs).toBeNull();
    await act(async () => resolve("two"));
    expect(recentRefreshes()[0].viewMs).not.toBeNull();
    expect(recentRefreshes()[0].viewMs).toBeGreaterThanOrEqual(0);
  });
});
