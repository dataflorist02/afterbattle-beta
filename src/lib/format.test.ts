import { describe, expect, it } from "vitest";
import { formatElapsed, formatNumber, formatPercent, formatThousands } from "./format";

const NBSP = String.fromCharCode(0xa0);

describe("number formatters keep a number in one piece (spec 35 D12)", () => {
  it("groups thousands with a non-breaking space in Polish", () => {
    expect(formatNumber(3_184, "pl")).toBe(`3${NBSP}184`);
    expect(formatNumber(1_234_567, "pl")).toBe(`1${NBSP}234${NBSP}567`);
    expect(formatNumber(3_184, "en")).toBe("3,184");
  });

  it("joins the number and its unit with a non-breaking space", () => {
    expect(formatThousands(21_700, "pl")).toBe(`21,7${NBSP}tys.`);
    expect(formatThousands(21_700, "en")).toBe("21.7k");
    expect(formatPercent(57, "pl")).toBe("57%");
  });

  it("never leaves an ordinary space inside a formatted number", () => {
    for (const value of [0, 999, 1_000, 12_345, 1_234_567])
      for (const text of [formatNumber(value, "pl"), formatThousands(value, "pl")])
        expect(text, text).not.toContain(" ");
  });
});

describe("measured times for Diagnostics (spec 36 A2)", () => {
  it("writes milliseconds below a second and seconds with one decimal from one", () => {
    expect(formatElapsed(0, "pl")).toBe(`0${NBSP}ms`);
    expect(formatElapsed(999, "pl")).toBe(`999${NBSP}ms`);
    expect(formatElapsed(999.6, "pl")).toBe(`1000${NBSP}ms`);
    expect(formatElapsed(1_000, "pl")).toBe(`1,0${NBSP}s`);
    expect(formatElapsed(3_250, "pl")).toBe(`3,3${NBSP}s`);
    expect(formatElapsed(3_250, "en")).toBe(`3.3${NBSP}s`);
  });

  it("writes a dash without a measured time", () => {
    for (const value of [null, undefined, Number.NaN, -1])
      expect(formatElapsed(value, "pl")).toBe("—");
  });
});
