import { describe, expect, it } from "vitest";
import { translate } from "./legacy";
describe("translations", () => {
  it("supports both languages", () => {
    expect(translate("pl", "session")).toBe("Sesja");
    expect(translate("en", "session")).toBe("Session");
  });
});
