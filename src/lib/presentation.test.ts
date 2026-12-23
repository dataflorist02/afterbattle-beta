import { describe, expect, it } from "vitest";

import { battleCountLabel, vehicleDisplayName } from "./presentation";
import { plain } from "../test/text";

describe("localized session language", () => {
  it.each([
    [0, "0 bitew"],
    [1, "1 bitwa"],
    [2, "2 bitwy"],
    [5, "5 bitew"],
    [12, "12 bitew"],
    [22, "22 bitwy"],
    [25, "25 bitew"],
  ] as const)("declines %i battles in Polish", (count, label) =>
    expect(plain(battleCountLabel(count, "pl"))).toBe(label),
  );
  it.each([
    [0, "0 battles"],
    [1, "1 battle"],
    [2, "2 battles"],
  ] as const)("pluralizes %i battles in English", (count, label) =>
    expect(plain(battleCountLabel(count, "en"))).toBe(label),
  );
});

describe("the name of a tank from its key", () => {
  it.each([
    ["uk-GB147_FV4025_Contriver", "FV4025 Contriver"],
    ["france-F136_AMX_67_Imbattable", "AMX 67 Imbattable"],
    ["usa-A179_Black_Rock", "Black Rock"],
    ["germany-G177_E65_Zwilling", "E65 Zwilling"],
  ])("uses one safe vehicle display-name fallback for %s", (technical, expected) => {
    expect(vehicleDisplayName({ vehicleKey: technical }, "en")).toBe(expected);
  });
  it("keeps an unknown format readable, bounded and never empty", () => {
    expect(vehicleDisplayName({ vehicleKey: "Prototype_42" }, "en")).toBe("Prototype 42");
    expect(vehicleDisplayName({ vehicleKey: "" }, "en")).toBe("Unknown vehicle");
    expect(vehicleDisplayName({ vehicleKey: "nation:tank" }, "en")).toBe("Unknown vehicle");
    expect(vehicleDisplayName({ vehicleKey: "vehicle-42" }, "en")).toBe("Unknown vehicle");
    expect(vehicleDisplayName({ vehicleKey: "x".repeat(200) }, "en").length).toBeLessThanOrEqual(
      80,
    );
  });
  it("is presentation-only and leaves vehicle identity untouched", () => {
    const source = { vehicleId: 33345, vehicleKey: "usa-A179_Black_Rock" };
    expect(vehicleDisplayName(source, "en")).toBe("Black Rock");
    expect(source).toEqual({ vehicleId: 33345, vehicleKey: "usa-A179_Black_Rock" });
  });
});
