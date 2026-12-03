/**
 * Spec 36 B6: a text the player sees without a click is a number and a short label, never a
 * descriptive sentence. This test walks every text of the interface (`ui.ts`) and every text of
 * the older dictionary (`legacy.ts`) that a component still uses, in Polish and in English, and
 * fails when one holds ", ", ": " or "(", or ends with a full stop.
 *
 * Outside the rule are only the three kinds the spec names (explanations behind ⓘ or in a
 * dialog of explanations, error messages, empty states) and the exceptions listed here, each
 * with its reason. A new text is under the rule by default.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { errorMessages } from "./errors";
import { legacyTexts } from "./legacy";
import { uiTexts } from "./ui";

/** Explanations: "Jak to działa" in Settings and the ⓘ of the Damast plate. */
const EXPLANATION_PREFIXES = ["how", "damastInfo"];
/** Explanations of the older dictionary: the dialog "Jak to liczymy" of hits and conversion. */
const LEGACY_EXPLANATIONS = [
  "attemptsHowIntro",
  "attemptsHowSkippedTitle",
  "attemptsHowNoneSkipped",
  "attemptsIndicatorCommon",
  "attemptsConversionNoShots",
  "attemptsConversionNoEnemyHits",
];

/** Error messages (the catalogue of error codes, `errors.ts`, is outside the rule as a whole). */
const ERRORS = [
  "tanksListError",
  "updateFailed",
  "gameFolderNotFound",
  "attemptsConversionSessionNotFound",
  "attemptsConversionInvalidWindow",
  "attemptsConversionDatabaseError",
  "attemptsConversionInvalidReport",
  "attemptsConversionUnavailable",
];

/** Empty states: what a place says while it has nothing to show yet. */
const EMPTY_STATES = [
  "noSessionYet",
  "noBattlesInSession",
  "noHighlights",
  "insightsCloseTanksTooFew",
  "insightsSessionTooSmall",
  "insightsBaselineTooSmall",
  "insightsNoData",
  "noTanks",
  "chartTooFew",
  "weeklyNoGoals",
  "whereTooFew",
  "teamsUnavailable",
  "notCounted",
  "partialBattle",
  "goalsEmpty",
  "goalsHistoryEmpty",
  "filterEmpty",
  "historyEmpty",
  "historyFilling",
  "sessionsEmpty",
  "settingsGameNone",
  "settingsWn8None",
  "settingsCatalogMissing",
  "ovEmpty",
  "ovBestNone",
  "ovBackgroundNone",
  "ovGoalsNone",
  "refNoCell",
  "refLowTier",
  "attemptsConversionNoEligible",
  "attemptsConversionSpgOnly",
  "attemptsConversionEmptySession",
  "attemptsConversionEmptyRecent",
  "paceNoBattles",
];

/** Exceptions, each with its reason. Nothing else is outside the rule. */
const EXCEPTIONS: Record<string, string> = {
  // Names for screen readers: never on screen, and a reader needs the whole phrase at once.
  chartLabel: "screen reader name of the damage chart",
  mapTileLabel: "screen reader name of a map tile (the tile shows the parts separately)",
  tileLabel: "screen reader name of a battle tile",
  mapBackground: "screen reader description of a map picture",
  historyThermogram: "screen reader name of the thermogram",
  historyThermogramCell: "screen reader name and tooltip of a thermogram cell",
  damastDotWin: "screen reader name of a dot under the Damast plate",
  damastDotLoss: "screen reader name of a dot under the Damast plate",
  damastDotBest: "screen reader name of the best battle's dot",
  ovSparkline: "screen reader name of a small trend chart",
  refLegendRange: "screen reader name and tooltip of a legend sign (the screen shows the sign)",
  refLegendMedian: "screen reader name and tooltip of a legend sign",
  refLegendOwn: "screen reader name and tooltip of a legend sign",
  refLegendP90: "screen reader name and tooltip of a legend sign",
  refBarLabel: "screen reader name of a reference bar",
  refBarLabelOwn: "the end of that name",
  welcomeStepDone: "screen reader name of a finished step of the first-run card",
  attemptsFunnelLabel: "screen reader name of the hits funnel",
  paceBarLabel: "screen reader name of the battle pace bar",
  // Questions in a dialog the player opened with a click: a decision needs a whole sentence.
  sessionEndConfirm: "confirmation dialog after 'Zakończ sesję'",
  goalsAbandonConfirm: "confirmation dialog after 'Porzuć'",
  deleteAllText: "confirmation dialog of deleting all data",
  // The first start: instructions before there is any number to show.
  firstRunText: "first-run instruction",
  firstRunHint: "first-run instruction",
  welcomeLead: "first-run card's lead",
  welcomeLeadShort: "first-run card's lead",
  welcomeFolderFound: "first-run card: the folder found, a path after its label",
  welcomeAddressHint: "first-run card: what the form of address changes",
  welcomeUpdatesLead: "first-run card of the update question",
  // Consent and privacy: what the app does with data must be said in whole sentences.
  privacyLocal: "privacy statement",
  privacyImages: "privacy statement",
  privacyNames: "privacy statement",
  privacyRoster: "privacy statement",
  updateAskText: "the update question (consent)",
  updateHint: "the update notice (consent)",
  // Settings: the line under an option's name explains the option (the author's decision is
  // asked for at the checkpoint: keep, or move behind an ⓘ in 1.1).
  settingsGameDesc: "description of a Settings option",
  settingsSavingDesc: "description of a Settings option",
  settingsLanguageDesc: "description of a Settings option",
  settingsAddressDesc: "description of a Settings option",
  settingsInactivityDesc: "description of a Settings option",
  settingsImportDesc: "description of a Settings option",
  settingsCatalogDesc: "description of a Settings option",
  settingsWn8Desc: "description of a Settings option (consent to the daily download)",
  settingsPrivacyStaysDesc: "description of a Settings option",
  settingsDeleteDesc: "description of a Settings option (what is deleted, for good)",
  settingsDiagnosticsDesc: "description of a Settings option",
  settingsVersionDesc: "description of a Settings option (the unofficial-tool notice)",
  settingsUpdatesDesc: "description of a Settings option (consent)",
  settingsReleasesDesc: "description of a Settings option",
};

const FORBIDDEN: [RegExp, string][] = [
  [/, /, "a comma joining two pieces"],
  [/: /, "a 'label: value' construction"],
  [/\(/, "a parenthesis"],
  [/\.$/, "a full stop at the end"],
];

const outside = (key: string) =>
  EXPLANATION_PREFIXES.some((prefix) => key.startsWith(prefix)) ||
  LEGACY_EXPLANATIONS.includes(key) ||
  ERRORS.includes(key) ||
  EMPTY_STATES.includes(key) ||
  key in EXCEPTIONS;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = `${dir}/${name}`;
    return statSync(path).isDirectory() ? files(path) : [path];
  });
}

/** The texts of the older dictionary that a component still shows: `translate(…, "key")`. */
function legacyKeysInUse(): string[] {
  const users = files("src")
    .filter((file) => /\.tsx?$/.test(file) && !/\.test\.|\/i18n\/|\/generated\//.test(file))
    .map((file) => readFileSync(file, "utf8"))
    .filter((source) => /i18n\/legacy"/.test(source))
    .join("\n");
  return Object.keys(legacyTexts.pl).filter((key) => new RegExp(`["'\`]${key}["'\`]`).test(users));
}

describe("texts are a number and a short label (spec 36 B6)", () => {
  const dictionaries: [
    name: string,
    keys: string[],
    texts: Record<string, Record<string, string>>,
  ][] = [
    ["ui", Object.keys(uiTexts.pl), uiTexts as never],
    ["legacy", legacyKeysInUse(), legacyTexts as never],
  ];

  it.each(["pl", "en"] as const)("no text under the rule breaks it (%s)", (language) => {
    const broken: string[] = [];
    for (const [name, keys, texts] of dictionaries)
      for (const key of keys) {
        if (outside(key)) continue;
        const value = texts[language][key];
        for (const [pattern, what] of FORBIDDEN)
          if (pattern.test(value)) broken.push(`${name}.${key}: ${what}: ${value}`);
      }
    expect(broken).toEqual([]);
  });

  it("walks the texts of the older dictionary that are still shown", () => {
    const used = legacyKeysInUse();
    expect(used).toContain("attemptsConversion");
    expect(used).toContain("paceTitle");
    expect(used.length).toBeGreaterThan(40);
  });

  it("lists only keys that exist, each kind once, and every exception with a reason", () => {
    const known = new Set([...Object.keys(uiTexts.pl), ...Object.keys(legacyTexts.pl)]);
    const listed = [...LEGACY_EXPLANATIONS, ...ERRORS, ...EMPTY_STATES, ...Object.keys(EXCEPTIONS)];
    for (const key of listed) expect(known.has(key), key).toBe(true);
    expect(new Set(listed).size).toBe(listed.length);
    for (const [key, reason] of Object.entries(EXCEPTIONS))
      expect(reason.length, key).toBeGreaterThan(10);
    // An exception that no longer breaks the rule is taken off the list.
    for (const key of Object.keys(EXCEPTIONS)) {
      const values = [uiTexts, legacyTexts].flatMap((texts) =>
        (["pl", "en"] as const).map(
          (language) => (texts[language] as Record<string, string>)[key] ?? "",
        ),
      );
      expect(
        values.some((value) => FORBIDDEN.some(([pattern]) => pattern.test(value))),
        `${key} needs no exception`,
      ).toBe(true);
    }
  });

  it("keeps the error catalogue as whole sentences (outside the rule)", () => {
    for (const message of Object.values(errorMessages)) {
      expect(message.pl).toMatch(/\.$/);
      expect(message.en).toMatch(/\.$/);
    }
  });
});
