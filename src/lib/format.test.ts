import { describe, expect, it } from "vitest";
import { formatNumber, formatPercent, formatThousands } from "./format";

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
