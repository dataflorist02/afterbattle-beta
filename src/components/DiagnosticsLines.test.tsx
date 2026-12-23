import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { noteDamast, resetDamastDiagnostics } from "../features/damast/diagnostics";
import { noteLive, resetLiveDiagnostics } from "../features/live/diagnostics";
import { LanguageProvider } from "../i18n/language";
import {
  beginRefreshQuery,
  noteDataChanged,
  noteSnapshot,
  resetRefreshLog,
} from "../lib/refreshLog";
import { plain } from "../test/text";
import type { Language } from "../types";
import { DiagnosticsLines, withInterface } from "./DiagnosticsLines";

const REPORT = JSON.stringify({
  schemaVersion: 4,
  recentImports: [
    { detectedAfterMs: 250, readAfterMs: 3250, parseMs: 12, storeMs: 8, dataChangedAfterMs: 3280 },
  ],
});

function lines(report: string, language: Language = "pl") {
  const { container } = render(
    <LanguageProvider initial={language}>
      <DiagnosticsLines report={report} />
    </LanguageProvider>,
  );
  return [...container.querySelectorAll(".diagnostic-line")].map((line) =>
    [...line.children].map((part) => plain(part.textContent ?? "")),
  );
}

beforeEach(() => {
  resetDamastDiagnostics();
  resetLiveDiagnostics();
  resetRefreshLog();
});
afterEach(cleanup);

describe("Diagnostics lines in Settings (spec 36 A1, A2)", () => {
  it("says so when nothing was drawn, imported or refreshed in this run", () => {
    expect(lines("{}")).toEqual([
      ["Tło", "brak w tym uruchomieniu"],
      ["Płyta Damastu", "brak w tym uruchomieniu"],
      ["Ostatnie importy", "brak w tym uruchomieniu"],
      ["Odświeżenie widoku", "brak w tym uruchomieniu"],
    ]);
  });

  it("names the plate's path, the forge and the reason it was skipped", () => {
    noteDamast({ path: "webgl2", forge: "started", reason: null });
    expect(lines("{}")[1]).toEqual(["Płyta Damastu", "WebGL2", "kucie wystartowało"]);
    cleanup();
    noteDamast({ path: "webgl2", forge: "skipped", reason: "already_forged" });
    expect(lines("{}")[1]).toEqual([
      "Płyta Damastu",
      "WebGL2",
      "kucie pominięte",
      "płyta wykuta wcześniej",
    ]);
    cleanup();
    noteDamast({ path: "still", forge: "skipped", reason: "no_webgl2" });
    expect(lines("{}", "en")[1]).toEqual([
      "Damast plate",
      "still image",
      "forging skipped",
      "no WebGL2",
    ]);
  });

  it("names the live background's path and why it stands still (spec 38, 2B)", () => {
    noteLive({ path: "webgl2", reason: null });
    expect(lines("{}")[0]).toEqual(["Tło", "WebGL2"]);
    cleanup();
    noteLive({ path: "still", reason: "context_lost" });
    expect(lines("{}")[0]).toEqual(["Tło", "obraz zastępczy", "utracony kontekst WebGL2"]);
    cleanup();
    noteLive({ path: "webgl2", reason: "reduced_motion" });
    expect(lines("{}", "en")[0]).toEqual(["Background", "WebGL2", "reduced motion"]);
  });

  it("lists the stages of the last imports and of the last refreshes as numbers with labels", () => {
    noteDataChanged(0);
    noteSnapshot(40);
    beginRefreshQuery()(1_250);
    expect(lines(REPORT).slice(2)).toEqual([
      [
        "Ostatnie importy",
        "250 ms wykrycie",
        "3,3 s odczyt",
        "12 ms parsowanie",
        "8 ms zapis",
        "3,3 s zdarzenie",
      ],
      ["Odświeżenie widoku", "40 ms dane", "1,3 s widok"],
    ]);
  });

  it("adds the interface part to the copied report and leaves a broken report alone", () => {
    noteLive({ path: "webgl2", reason: null });
    noteDamast({ path: "webgl2", forge: "waiting", reason: "waiting_for_front" });
    noteDataChanged(0);
    noteSnapshot(40);
    const copied = JSON.parse(withInterface(REPORT));
    expect(copied.schemaVersion).toBe(4);
    expect(copied.interface).toEqual({
      background: { path: "webgl2", reason: null },
      damast: { path: "webgl2", forge: "waiting", reason: "waiting_for_front" },
      refreshes: [{ snapshotMs: 40, viewMs: null }],
    });
    expect(withInterface("not json")).toBe("not json");
  });
});
