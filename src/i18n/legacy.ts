import type { Language } from "../types";

const en = {
  session: "Session",
  damage: "Avg damage",
  unknownVehicle: "Unknown vehicle",
  paceObviousCount: "Obvious",
  paceBorderlineCount: "Possible",
  paceStandardCount: "Standard",
  paceUnknownCount: "Unavailable",
  paceUnavailableCount: "{battles} without classification",
  paceNoBattles: "Pace context will appear after the first complete battle is detected.",
  attemptsConversion: "Attempts and conversion",
  attemptsConversionScope: "Analysis scope",
  attemptsConversionSession: "Session",
  attemptsConversionRecentRange: "Last {count} battles",
  attemptsConversionHitRate: "Hit rate",
  attemptsConversionPenetrationRate: "Penetration rate among direct hits",
  attemptsConversionNoShots: "{battles} with no shots {verb} excluded from this rate.",
  attemptsConversionNoEnemyHits:
    "{battles} with no direct enemy hits {verb} excluded from this rate.",
  attemptsConversionTeamHits: "Team hits",
  attemptsConversionExplosionHits: "Explosion hits",
  attemptsConversionDamage: "Damage",
  attemptsConversionNoEligible:
    "There are no battles eligible for this analysis in the selected scope.",
  attemptsConversionSpgOnly: "This analysis does not support SPGs yet.",
  attemptsConversionEmptySession: "This session does not contain any battles yet.",
  attemptsConversionEmptyRecent: "No battles are available in this scope.",
  attemptsConversionLoading: "Loading attempts and conversion…",
  attemptsConversionRetry: "Try again",
  attemptsConversionSessionNotFound: "This session could not be found.",
  attemptsConversionInvalidWindow: "Unsupported battle range.",
  attemptsConversionDatabaseError: "Local data could not be read.",
  attemptsConversionInvalidReport: "The report has an invalid format.",
  attemptsConversionUnavailable: "Attempts and conversion is temporarily unavailable.",
  attemptsReasonPartialReplay: "Incomplete replay data",
  attemptsReasonResultsProvenanceMissing: "Confirmed battle results unavailable",
  attemptsReasonParserTooOld: "Older data version",
  attemptsReasonUnsupportedSchema: "Unsupported data schema",
  attemptsReasonUnsupportedMode: "Unsupported battle mode",
  attemptsReasonInvalidTeamStructure: "Unusual team structure",
  attemptsReasonVehicleClassCatalogUnavailable: "Vehicle class catalog unavailable",
  attemptsReasonVehicleClassUnknown: "Unknown vehicle class",
  attemptsReasonVehicleClassConflict: "Ambiguous vehicle class",
  attemptsReasonUnsupportedVehicleMechanics: "Unsupported vehicle mechanics",
  attemptsReasonMissingCounters: "Required counters unavailable",
  attemptsReasonCounterOutOfRange: "Counter outside valid range",
  attemptsReasonCounterConflict: "Conflicting counters",
};

const pl: Record<keyof typeof en, string> = {
  session: "Sesja",
  damage: "Śr. obrażenia",
  unknownVehicle: "Nieznany pojazd",
  paceObviousCount: "Ewidentne",
  paceBorderlineCount: "Graniczne",
  paceStandardCount: "Standardowe",
  paceUnknownCount: "Niedostępne",
  paceUnavailableCount: "{battles} bez klasyfikacji",
  paceNoBattles: "Kontekst pojawi się po pierwszej pełnej bitwie.",
  attemptsConversion: "Próby i konwersja",
  attemptsConversionScope: "Zakres analizy",
  attemptsConversionSession: "Sesja",
  attemptsConversionRecentRange: "Ostatnie {count} bitew",
  attemptsConversionHitRate: "Wskaźnik trafień",
  attemptsConversionPenetrationRate: "Penetracje wśród bezpośrednich trafień",
  attemptsConversionNoShots: "{battles} bez oddanego strzału nie {verb} do tego wskaźnika.",
  attemptsConversionNoEnemyHits:
    "{battles} bez bezpośredniego trafienia nie {verb} do tego wskaźnika.",
  attemptsConversionTeamHits: "Trafienia sojuszników",
  attemptsConversionExplosionHits: "Trafienia eksplozją",
  attemptsConversionDamage: "Obrażenia",
  attemptsConversionNoEligible:
    "W wybranym zakresie nie ma bitew kwalifikujących się do tej analizy.",
  attemptsConversionSpgOnly: "Ta analiza nie obsługuje jeszcze artylerii.",
  attemptsConversionEmptySession: "Ta sesja nie zawiera jeszcze bitew.",
  attemptsConversionEmptyRecent: "Brak bitew w tym zakresie.",
  attemptsConversionLoading: "Ładowanie prób i konwersji…",
  attemptsConversionRetry: "Spróbuj ponownie",
  attemptsConversionSessionNotFound: "Nie znaleziono tej sesji.",
  attemptsConversionInvalidWindow: "Nieobsługiwany zakres bitew.",
  attemptsConversionDatabaseError: "Nie udało się odczytać lokalnych danych.",
  attemptsConversionInvalidReport: "Raport ma nieprawidłowy format.",
  attemptsConversionUnavailable: "Próby i konwersja są chwilowo niedostępne.",
  attemptsReasonPartialReplay: "Niepełne dane replaya",
  attemptsReasonResultsProvenanceMissing: "Brak potwierdzonych wyników bitwy",
  attemptsReasonParserTooOld: "Starsza wersja danych",
  attemptsReasonUnsupportedSchema: "Nieobsługiwany schemat danych",
  attemptsReasonUnsupportedMode: "Nieobsługiwany tryb bitwy",
  attemptsReasonInvalidTeamStructure: "Nietypowa struktura drużyn",
  attemptsReasonVehicleClassCatalogUnavailable: "Katalog klas pojazdów niedostępny",
  attemptsReasonVehicleClassUnknown: "Nieznana klasa pojazdu",
  attemptsReasonVehicleClassConflict: "Niejednoznaczna klasa pojazdu",
  attemptsReasonUnsupportedVehicleMechanics: "Nieobsługiwana mechanika pojazdu",
  attemptsReasonMissingCounters: "Brak wymaganych liczników",
  attemptsReasonCounterOutOfRange: "Nieprawidłowy zakres licznika",
  attemptsReasonCounterConflict: "Sprzeczne liczniki",
};

const attemptsConversionV2 = {
  en: {
    attemptsConversionSupportedContext: "{eligible} of {selected} battles in the analysis",
    attemptsFunnelShots: "Shots",
    attemptsFunnelHits: "Hits",
    attemptsFunnelPenetrations: "Penetrations",
    attemptsFunnelHitRate: "{percent} hit",
    attemptsFunnelPenetrationRate: "{percent} penetrate",
    attemptsFunnelNoRate: "no rate",
    attemptsFunnelLabel: "Shots {shots}, hits {hits}, penetrations {penetrations}",
    attemptsHowCounted: "How we count this",
    attemptsHowIntro:
      "Hits are shots that hit an enemy directly. Penetrations are the share of those direct hits that penetrated. Each rate uses only battles whose replay has the counters it needs.",
    attemptsHowSkippedTitle: "Battles left out, per indicator",
    attemptsHowSkippedCount: "{count} left out",
    attemptsHowNoneSkipped: "No battle was left out in this range.",
    attemptsHowClose: "Close",
    attemptsIndicatorCommon: "All indicators (supported battle)",
    paceTitle: "Battle pace",
    paceLineFull: "{oneSided} of {total} · one-sided course",
    paceLinePartial: "{oneSided} of {total} classified · one-sided course",
    paceLineNone: "0 of {total} · one-sided course",
    paceLinePartialNone: "0 of {total} classified · one-sided course",
    paceBarLabel:
      "Battles by course: obvious {obvious}, borderline {borderline}, standard {standard}, unavailable {unknown}",
  },
  pl: {
    attemptsConversionSupportedContext: "{eligible} z {selected} bitew w analizie",
    attemptsFunnelShots: "Strzały",
    attemptsFunnelHits: "Trafienia",
    attemptsFunnelPenetrations: "Przebicia",
    attemptsFunnelHitRate: "{percent} trafia",
    attemptsFunnelPenetrationRate: "{percent} przebija",
    attemptsFunnelNoRate: "brak wskaźnika",
    attemptsFunnelLabel: "Strzały {shots}, trafienia {hits}, przebicia {penetrations}",
    attemptsHowCounted: "Jak to liczymy",
    attemptsHowIntro:
      "Trafienia to strzały, które trafiły przeciwnika bezpośrednio. Przebicia to część tych trafień, która przebiła pancerz. Każdy wskaźnik liczymy tylko z bitew, których powtórka ma potrzebne liczniki.",
    attemptsHowSkippedTitle: "Pominięte bitwy według wskaźnika",
    attemptsHowSkippedCount: "pominięto {count}",
    attemptsHowNoneSkipped: "W tym zakresie nie pominięto żadnej bitwy.",
    attemptsHowClose: "Zamknij",
    attemptsIndicatorCommon: "Wszystkie wskaźniki (obsługiwana bitwa)",
    paceTitle: "Tempo bitew",
    paceLineFull: "{oneSided} z {total} · jednostronny przebieg",
    paceLinePartial: "{oneSided} z {total} sklasyfikowanych · jednostronny przebieg",
    paceLineNone: "0 z {total} · jednostronny przebieg",
    paceLinePartialNone: "0 z {total} sklasyfikowanych · jednostronny przebieg",
    paceBarLabel:
      "Bitwy według przebiegu: ewidentne {obvious}, graniczne {borderline}, standardowe {standard}, niedostępne {unknown}",
  },
} as const;
const copy = { en, pl };

/** The older texts by language (tests scan them, e.g. for ambiguous wording). */
export const legacyTexts = {
  en: { ...en, ...attemptsConversionV2.en },
  pl: { ...pl, ...attemptsConversionV2.pl },
};
export type TranslationKey = keyof typeof en | keyof typeof attemptsConversionV2.en;
export function translate(
  language: Language,
  key: TranslationKey,
  params?: Record<string, string | number>,
) {
  let value: string =
    key in attemptsConversionV2.en
      ? attemptsConversionV2[language][key as keyof typeof attemptsConversionV2.en]
      : copy[language][key as keyof typeof en];
  for (const [name, replacement] of Object.entries(params ?? {}))
    value = value.replace(`{${name}}`, String(replacement));
  return value;
}
