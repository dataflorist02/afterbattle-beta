/**
 * Plural forms (spec 35 §4b): one function for every number next to a noun. Polish by
 * Intl.PluralRules("pl"): one, few, many, and other for fractions ("2,5 bitwy", the genitive
 * singular in every case); English one / other. Cases: nominative ("5 bitew"), locative
 * ("w 5 bitwach"), accusative ("1 sesję temu") and genitive after "z" ("1 z 6 bitew").
 */
import type { Language } from "../types";
import { NBSP } from "./format";

export const NOUNS = [
  "bitwa",
  "sesja",
  "czołg",
  "wygrana",
  "porażka",
  "punkt",
  "dzień",
  "minuta",
  "mapa",
  "cel",
  // Beyond the ten of spec 35 §4b, for the texts that count damage, vehicles and results.
  "obrażenia",
  "pojazd",
  "wynik",
  "odznaka",
] as const;
export type Noun = (typeof NOUNS)[number];
/** nom: mianownik, loc: miejscownik, acc: biernik, gen: dopełniacz (after "z"). */
export type GrammaticalCase = "nom" | "loc" | "acc" | "gen";

interface PolishForms {
  /** Nominative: 1, 2–4 (22–24, …), 5+ (and 0, 12–14, 25, …). */
  one: string;
  few: string;
  many: string;
  /** Genitive singular: fractions in every case, one after "z". */
  genOne: string;
  /** Genitive plural, after "z" for every whole number above one. */
  genMany: string;
  locOne: string;
  locMany: string;
  accOne: string;
}

const PL: Record<Noun, PolishForms> = {
  bitwa: {
    one: "bitwa",
    few: "bitwy",
    many: "bitew",
    genOne: "bitwy",
    genMany: "bitew",
    locOne: "bitwie",
    locMany: "bitwach",
    accOne: "bitwę",
  },
  sesja: {
    one: "sesja",
    few: "sesje",
    many: "sesji",
    genOne: "sesji",
    genMany: "sesji",
    locOne: "sesji",
    locMany: "sesjach",
    accOne: "sesję",
  },
  czołg: {
    one: "czołg",
    few: "czołgi",
    many: "czołgów",
    genOne: "czołgu",
    genMany: "czołgów",
    locOne: "czołgu",
    locMany: "czołgach",
    accOne: "czołg",
  },
  wygrana: {
    one: "wygrana",
    few: "wygrane",
    many: "wygranych",
    genOne: "wygranej",
    genMany: "wygranych",
    locOne: "wygranej",
    locMany: "wygranych",
    accOne: "wygraną",
  },
  porażka: {
    one: "porażka",
    few: "porażki",
    many: "porażek",
    genOne: "porażki",
    genMany: "porażek",
    locOne: "porażce",
    locMany: "porażkach",
    accOne: "porażkę",
  },
  punkt: {
    one: "punkt",
    few: "punkty",
    many: "punktów",
    genOne: "punktu",
    genMany: "punktów",
    locOne: "punkcie",
    locMany: "punktach",
    accOne: "punkt",
  },
  dzień: {
    one: "dzień",
    few: "dni",
    many: "dni",
    genOne: "dnia",
    genMany: "dni",
    locOne: "dniu",
    locMany: "dniach",
    accOne: "dzień",
  },
  minuta: {
    one: "minuta",
    few: "minuty",
    many: "minut",
    genOne: "minuty",
    genMany: "minut",
    locOne: "minucie",
    locMany: "minutach",
    accOne: "minutę",
  },
  mapa: {
    one: "mapa",
    few: "mapy",
    many: "map",
    genOne: "mapy",
    genMany: "map",
    locOne: "mapie",
    locMany: "mapach",
    accOne: "mapę",
  },
  cel: {
    one: "cel",
    few: "cele",
    many: "celów",
    genOne: "celu",
    genMany: "celów",
    locOne: "celu",
    locMany: "celach",
    accOne: "cel",
  },
  obrażenia: {
    one: "obrażenie",
    few: "obrażenia",
    many: "obrażeń",
    genOne: "obrażenia",
    genMany: "obrażeń",
    locOne: "obrażeniu",
    locMany: "obrażeniach",
    accOne: "obrażenie",
  },
  pojazd: {
    one: "pojazd",
    few: "pojazdy",
    many: "pojazdów",
    genOne: "pojazdu",
    genMany: "pojazdów",
    locOne: "pojeździe",
    locMany: "pojazdach",
    accOne: "pojazd",
  },
  wynik: {
    one: "wynik",
    few: "wyniki",
    many: "wyników",
    genOne: "wyniku",
    genMany: "wyników",
    locOne: "wyniku",
    locMany: "wynikach",
    accOne: "wynik",
  },
  odznaka: {
    one: "odznaka",
    few: "odznaki",
    many: "odznak",
    genOne: "odznaki",
    genMany: "odznak",
    locOne: "odznace",
    locMany: "odznakach",
    accOne: "odznakę",
  },
};

const EN: Record<Noun, [string, string]> = {
  bitwa: ["battle", "battles"],
  sesja: ["session", "sessions"],
  czołg: ["tank", "tanks"],
  wygrana: ["win", "wins"],
  porażka: ["defeat", "defeats"],
  punkt: ["point", "points"],
  dzień: ["day", "days"],
  minuta: ["minute", "minutes"],
  mapa: ["map", "maps"],
  cel: ["goal", "goals"],
  obrażenia: ["damage", "damage"],
  pojazd: ["vehicle", "vehicles"],
  wynik: ["result", "results"],
  odznaka: ["mark", "marks"],
};

const rules = {
  pl: new Intl.PluralRules("pl-PL"),
  en: new Intl.PluralRules("en-GB"),
};

/** The CLDR category of `count`: one, few, many or other (fractions); English one / other. */
export function pluralCategory(count: number, language: Language): Intl.LDMLPluralRule {
  return (language === "pl" ? rules.pl : rules.en).select(count);
}

/** The word for `count` of `noun` in the given case, without the number. */
export function pluralWord(
  count: number,
  noun: Noun,
  language: Language,
  grammaticalCase: GrammaticalCase = "nom",
): string {
  if (language !== "pl") return EN[noun][rules.en.select(count) === "one" ? 0 : 1];
  const forms = PL[noun];
  const category = rules.pl.select(count);
  if (category === "other") return forms.genOne;
  const one = category === "one";
  switch (grammaticalCase) {
    case "loc":
      return one ? forms.locOne : forms.locMany;
    case "gen":
      return one ? forms.genOne : forms.genMany;
    case "acc":
      return one ? forms.accOne : category === "few" ? forms.few : forms.many;
    default:
      return one ? forms.one : category === "few" ? forms.few : forms.many;
  }
}

const numbers = {
  pl: new Intl.NumberFormat("pl-PL", {
    maximumFractionDigits: 2,
    useGrouping: "always" as unknown as boolean,
  }),
  en: new Intl.NumberFormat("en-GB", { maximumFractionDigits: 2 }),
};

/** The number and its word as one piece ("5 bitew", "w 1 bitwie" without the "w"). */
export function countOf(
  count: number,
  noun: Noun,
  language: Language,
  grammaticalCase: GrammaticalCase = "nom",
): string {
  const number = (language === "pl" ? numbers.pl : numbers.en).format(count);
  return `${number}${NBSP}${pluralWord(count, noun, language, grammaticalCase)}`;
}

/**
 * "1 bitwa losowa", "2 bitwy losowe", "6 bitew losowych" (spec 36 B6); English "1 random
 * battle", "6 random battles". The adjective agrees with the number like the noun does.
 */
export function randomBattles(count: number, language: Language): string {
  const number = (language === "pl" ? numbers.pl : numbers.en).format(count);
  if (language !== "pl") return `${number}${NBSP}random${NBSP}${pluralWord(count, "bitwa", "en")}`;
  const category = rules.pl.select(count);
  const adjective =
    category === "one"
      ? "losowa"
      : category === "few"
        ? "losowe"
        : category === "many"
          ? "losowych"
          : "losowej";
  return `${number}${NBSP}${pluralWord(count, "bitwa", "pl")}${NBSP}${adjective}`;
}

/**
 * Short labels standing after a number of their own ("0 konfliktów", spec 37 point 6): one / few
 * / many in Polish, one / other in English. The number is its own element, so only the words are
 * here.
 */
const LABELS = {
  stored: {
    pl: ["bitwa w bazie", "bitwy w bazie", "bitew w bazie"],
    en: ["battle stored", "battles stored"],
  },
  teamHits: {
    pl: ["trafienie w sojusznika", "trafienia w sojuszników", "trafień w sojuszników"],
    en: ["team hit", "team hits"],
  },
  explosionHits: {
    pl: ["trafienie eksplozją", "trafienia eksplozją", "trafień eksplozją"],
    en: ["explosion hit", "explosion hits"],
  },
  damage: { pl: ["obrażenie", "obrażenia", "obrażeń"], en: ["damage", "damage"] },
  recalculated: {
    pl: ["przeliczona", "przeliczone", "przeliczonych"],
    en: ["recalculated", "recalculated"],
  },
  notRandom: {
    pl: ["pominięta nielosowa", "pominięte nielosowe", "pominiętych nielosowych"],
    en: ["skipped non-random", "skipped non-random"],
  },
  withoutFile: {
    pl: ["bez pliku", "bez pliku", "bez pliku"],
    en: ["without a file", "without a file"],
  },
  conflicts: { pl: ["konflikt", "konflikty", "konfliktów"], en: ["conflict", "conflicts"] },
  partialRecords: {
    pl: ["niepełny zapis", "niepełne zapisy", "niepełnych zapisów"],
    en: ["partial record", "partial records"],
  },
  emptySessions: {
    pl: ["pusta sesja", "puste sesje", "pustych sesji"],
    en: ["empty session", "empty sessions"],
  },
  // Battle (spec 38, stage 4): what the player destroyed so far, who is left, the points lost.
  kills: {
    pl: ["zniszczenie", "zniszczenia", "zniszczeń"],
    en: ["destroyed", "destroyed"],
  },
  survivors: { pl: ["ocalał", "ocalały", "ocalało"], en: ["survived", "survived"] },
  points: { pl: ["pkt", "pkt", "pkt"], en: ["pt", "pts"] },
  completed: { pl: ["ukończone", "ukończone", "ukończonych"], en: ["completed", "completed"] },
  failed: { pl: ["nieudane", "nieudane", "nieudanych"], en: ["failed", "failed"] },
  abandoned: { pl: ["porzucone", "porzucone", "porzuconych"], en: ["abandoned", "abandoned"] },
} satisfies Record<
  string,
  { pl: [one: string, few: string, many: string]; en: [one: string, other: string] }
>;
export type CountLabel = keyof typeof LABELS;
export const COUNT_LABELS = Object.keys(LABELS) as CountLabel[];

/** The label for `count`, without the number; the plural when there is no number ("—"). */
export function countLabel(count: number | null, label: CountLabel, language: Language): string {
  const { pl, en } = LABELS[label];
  if (language !== "pl") return en[count !== null && rules.en.select(count) === "one" ? 0 : 1];
  const category = count === null ? "many" : rules.pl.select(count);
  return pl[category === "one" ? 0 : category === "few" ? 1 : 2];
}
