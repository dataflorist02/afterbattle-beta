import { act, cleanup, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "../i18n/language";
import * as fx from "../test/fixtures";

const mocks = vi.hoisted(() => ({ gameImage: vi.fn(), vehicleNames: vi.fn() }));
vi.mock("../api", () => ({ api: mocks }));

const { HistoryRows, groupByDay } = await import("./HistoryRows");
const {
  clearGameImages,
  scaledImage,
  pictureSize,
  boxSize,
  needsSoftFit,
  useGameImage,
  useVisible,
} = await import("../hooks/useGameImage");

/** A picture of a map, asked for once its place is on screen. No screen shows one in 1.1. */
function Picture() {
  const [place, setPlace] = useState<HTMLElement | null>(null);
  const image = useGameImage("map", "91_test_valley", {
    box: boxSize(160, 75, 1),
    enabled: useVisible(place),
  });
  return <div ref={setPlace} data-testid="tile" data-loaded={image !== null} />;
}

const NOW = new Date(2026, 10, 14, 12, 0).getTime();
const at = (day: number, hour = 21) => new Date(2026, 10, day, hour, 0).getTime();

async function flush() {
  for (let index = 0; index < 4; index++) await act(async () => Promise.resolve());
}

beforeEach(() => {
  clearGameImages();
  mocks.gameImage.mockReset().mockResolvedValue(new ArrayBuffer(0));
});
afterEach(cleanup);

describe("day headers (E5-flare §5)", () => {
  it("groups consecutive battles by calendar day and names today and yesterday", () => {
    const groups = groupByDay(
      [
        { battleTime: at(14, 9) },
        { battleTime: at(14, 1) },
        { battleTime: at(13) },
        { battleTime: at(10) },
      ],
      NOW,
    );
    expect(groups.map((group) => [group.days, group.items.length])).toEqual([
      [0, 2],
      [1, 1],
      [4, 1],
    ]);
    expect(groupByDay([], NOW)).toEqual([]);
  });
});

describe("map pictures (E5-flare §0, §7)", () => {
  it("asks for a picture only once the element is visible", async () => {
    const observers: { callback: IntersectionObserverCallback; observed: Element[] }[] = [];
    class FakeObserver {
      observed: Element[] = [];
      constructor(public callback: IntersectionObserverCallback) {
        observers.push(this);
      }
      observe(element: Element) {
        this.observed.push(element);
      }
      disconnect() {}
    }
    vi.stubGlobal("IntersectionObserver", FakeObserver);
    try {
      render(<Picture />);
      await flush();
      expect(mocks.gameImage).not.toHaveBeenCalled();
      expect(screen.getByTestId("tile")).toHaveAttribute("data-loaded", "false");
      await act(async () =>
        observers[0].callback(
          [{ isIntersecting: true } as IntersectionObserverEntry],
          observers[0] as unknown as IntersectionObserver,
        ),
      );
      await flush();
      expect(mocks.gameImage).toHaveBeenCalledWith("map", "91_test_valley", 192, 80);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("keeps the original bytes when the engine cannot scale and scales otherwise", async () => {
    const bytes = new Uint8Array([1, 2, 3]).buffer;
    expect((await scaledImage(bytes, { width: 320, height: 100 })).size).toBe(3);
    expect((await scaledImage(bytes, undefined)).size).toBe(3);
    const drawn: number[][] = [];
    vi.stubGlobal("createImageBitmap", async () => ({ width: 1000, height: 470, close() {} }));
    vi.stubGlobal(
      "OffscreenCanvas",
      class {
        constructor(
          public width: number,
          public height: number,
        ) {}
        getContext() {
          return { drawImage: (_: unknown, ...args: number[]) => drawn.push(args) };
        }
        async convertToBlob() {
          return new Blob([new Uint8Array(7)]);
        }
      },
    );
    try {
      expect((await scaledImage(bytes, { width: 320, height: 100 })).size).toBe(7);
      expect(drawn[0]).toEqual([0, 0, 320, 150]);
      // A tall box: scaled by height, so `cover` never stretches it again (E5-maps-hd §5).
      expect((await scaledImage(bytes, { width: 128, height: 128 })).size).toBe(7);
      expect(drawn[1]).toEqual([0, 0, 272, 128]);
      expect((await scaledImage(bytes, { width: 2000, height: 100 })).size).toBe(3);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

/** Header bytes of a synthetic PNG of the given size (no real picture). */
function pngHeader(width: number, height: number): ArrayBuffer {
  const bytes = new Uint8Array(32);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  new DataView(bytes.buffer).setUint32(16, width);
  new DataView(bytes.buffer).setUint32(20, height);
  return bytes.buffer;
}

describe("sharp map pictures (E5-maps-hd)", () => {
  it("reads the picture size from the PNG header", () => {
    expect(pictureSize(pngHeader(500, 235))).toEqual({ width: 500, height: 235 });
    expect(pictureSize(new Uint8Array([1, 2, 3]).buffer)).toEqual({ width: 0, height: 0 });
  });

  it("asks for the box in device pixels, rounded up in steps", () => {
    expect(boxSize(160, 75, 1)).toEqual({ width: 192, height: 80 });
    expect(boxSize(1000, 60, 2)).toEqual({ width: 2048, height: 128 });
    expect(boxSize(2200, 520, 1.25)).toEqual({ width: 2752, height: 656 });
    expect(boxSize(0.2, 0.2, 1)).toEqual({ width: 64, height: 16 });
    expect(boxSize(5000, 3000, 2)).toEqual({ width: 4096, height: 4096 });
  });

  it("never shows a picture more than 1.25 times its pixels", () => {
    expect(needsSoftFit({ width: 625, height: 100 }, { width: 500, height: 235 })).toBe(false);
    expect(needsSoftFit({ width: 626, height: 100 }, { width: 500, height: 235 })).toBe(true);
    expect(needsSoftFit({ width: 100, height: 294 }, { width: 500, height: 235 })).toBe(true);
    expect(needsSoftFit({ width: 2048, height: 96 }, { width: 2048, height: 96 })).toBe(false);
    expect(needsSoftFit({ width: 100, height: 100 }, { width: 0, height: 0 })).toBe(false);
  });
});

describe("render time (E5-flare §7)", () => {
  it("draws 200 history rows quickly", () => {
    const rows = fx.historyPage(200).items;
    const started = performance.now();
    render(
      <LanguageProvider initial="pl">
        <HistoryRows items={rows} onOpenBattle={() => undefined} now={NOW} />
      </LanguageProvider>,
    );
    const history = performance.now() - started;
    expect(screen.getAllByRole("button")).toHaveLength(200);
    expect(history).toBeLessThan(3_000);
  });
});
