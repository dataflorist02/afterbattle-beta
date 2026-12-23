import { describe, expect, it } from "vitest";
import { NBSP } from "./format";
import {
  COUNT_LABELS,
  NOUNS,
  countLabel,
  countOf,
  pluralWord,
  randomBattles,
  type CountLabel,
  type Noun,
} from "./plural";

// Spec 35 §4b: one function for Polish plural forms (Intl.PluralRules("pl")), with cases.
const NUMBERS = [0, 1, 2, 4, 5, 11, 12, 14, 21, 22, 25, 101, 102, 111, 112, 122, 1.5] as const;

/** The CLDR category of each number in Polish, written out (not computed by the code tested). */
const CATEGORY: Record<number, "one" | "few" | "many" | "other"> = {
  0: "many",
  1: "one",
  2: "few",
  4: "few",
  5: "many",
  11: "many",
  12: "many",
  14: "many",
  21: "many",
  22: "few",
  25: "many",
  101: "many",
  102: "few",
  111: "many",
  112: "many",
  122: "few",
  1.5: "other",
};

/** Nominative one / few / many, the fraction (genitive singular). */
const NOMINATIVE: Record<string, [string, string, string, string]> = {
  bitwa: ["bitwa", "bitwy", "bitew", "bitwy"],
  sesja: ["sesja", "sesje", "sesji", "sesji"],
  czołg: ["czołg", "czołgi", "czołgów", "czołgu"],
  wygrana: ["wygrana", "wygrane", "wygranych", "wygranej"],
  porażka: ["porażka", "porażki", "porażek", "porażki"],
  punkt: ["punkt", "punkty", "punktów", "punktu"],
  dzień: ["dzień", "dni", "dni", "dnia"],
  minuta: ["minuta", "minuty", "minut", "minuty"],
  mapa: ["mapa", "mapy", "map", "mapy"],
  cel: ["cel", "cele", "celów", "celu"],
};
/** Locative ("w 1 bitwie", "w 5 bitwach"), one / plural. */
const LOCATIVE: Record<string, [string, string]> = {
  bitwa: ["bitwie", "bitwach"],
  sesja: ["sesji", "sesjach"],
  czołg: ["czołgu", "czołgach"],
  wygrana: ["wygranej", "wygranych"],
  porażka: ["porażce", "porażkach"],
  punkt: ["punkcie", "punktach"],
  dzień: ["dniu", "dniach"],
  minuta: ["minucie", "minutach"],
  mapa: ["mapie", "mapach"],
  cel: ["celu", "celach"],
};
/** Accusative one ("1 sesję temu"); few and many are as in the nominative. */
const ACCUSATIVE_ONE: Record<string, string> = {
  bitwa: "bitwę",
  sesja: "sesję",
  czołg: "czołg",
  wygrana: "wygraną",
  porażka: "porażkę",
  punkt: "punkt",
  dzień: "dzień",
  minuta: "minutę",
  mapa: "mapę",
  cel: "cel",
};
/** Genitive after "z" ("1 z 6 bitew"): one (and fractions) / plural. */
const GENITIVE: Record<string, [string, string]> = {
  bitwa: ["bitwy", "bitew"],
  sesja: ["sesji", "sesji"],
  czołg: ["czołgu", "czołgów"],
  wygrana: ["wygranej", "wygranych"],
  porażka: ["porażki", "porażek"],
  punkt: ["punktu", "punktów"],
  dzień: ["dnia", "dni"],
  minuta: ["minuty", "minut"],
  mapa: ["mapy", "map"],
  cel: ["celu", "celów"],
};
const ENGLISH: Record<string, [string, string]> = {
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
};

describe("Polish plural forms (spec 35 §4b)", () => {
  it("knows the ten words of the dictionary and the four more the texts need", () => {
    expect([...NOUNS].sort()).toEqual(
      [...Object.keys(NOMINATIVE), "obrażenia", "pojazd", "wynik", "odznaka"].sort(),
    );
  });

  it("declines a mark of excellence", () => {
    const forms = (grammaticalCase: "nom" | "gen" | "loc" | "acc") =>
      [1, 2, 5, 12, 22, 25, 1.5].map((count) =>
        pluralWord(count, "odznaka", "pl", grammaticalCase),
      );
    expect(forms("nom").join(" ")).toBe("odznaka odznaki odznak odznak odznaki odznak odznaki");
    expect(forms("gen").join(" ")).toBe("odznaki odznak odznak odznak odznak odznak odznaki");
    expect(forms("loc").join(" ")).toBe(
      "odznace odznakach odznakach odznakach odznakach odznakach odznaki",
    );
    expect(forms("acc").join(" ")).toBe("odznakę odznaki odznak odznak odznaki odznak odznaki");
    expect(countOf(3, "odznaka", "pl")).toBe(`3${NBSP}odznaki`);
    expect(countOf(1, "odznaka", "en")).toBe(`1${NBSP}mark`);
    expect(countOf(3, "odznaka", "en")).toBe(`3${NBSP}marks`);
  });

  it("declines the three more words", () => {
    const forms = (noun: Noun) =>
      [1, 2, 5, 22, 1.5].map((count) => [
        pluralWord(count, noun, "pl"),
        pluralWord(count, noun, "pl", "gen"),
      ]);
    expect(forms("obrażenia")).toEqual([
      ["obrażenie", "obrażenia"],
      ["obrażenia", "obrażeń"],
      ["obrażeń", "obrażeń"],
      ["obrażenia", "obrażeń"],
      ["obrażenia", "obrażenia"],
    ]);
    expect(forms("pojazd")).toEqual([
      ["pojazd", "pojazdu"],
      ["pojazdy", "pojazdów"],
      ["pojazdów", "pojazdów"],
      ["pojazdy", "pojazdów"],
      ["pojazdu", "pojazdu"],
    ]);
    expect(forms("wynik")).toEqual([
      ["wynik", "wyniku"],
      ["wyniki", "wyników"],
      ["wyników", "wyników"],
      ["wyniki", "wyników"],
      ["wyniku", "wyniku"],
    ]);
    expect(pluralWord(5, "obrażenia", "en")).toBe("damage");
    expect(pluralWord(1, "obrażenia", "en")).toBe("damage");
    expect(pluralWord(2, "pojazd", "en")).toBe("vehicles");
    expect(pluralWord(1, "wynik", "en")).toBe("result");
  });

  for (const noun of Object.keys(NOMINATIVE) as Noun[]) {
    it(`declines "${noun}" for every number of the table, in four cases`, () => {
      for (const number of NUMBERS) {
        const category = CATEGORY[number];
        const index = { one: 0, few: 1, many: 2, other: 3 }[category];
        const fraction = category === "other";
        expect(pluralWord(number, noun, "pl"), `${number} ${noun}`).toBe(NOMINATIVE[noun][index]);
        expect(pluralWord(number, noun, "pl", "loc"), `w ${number}`).toBe(
          fraction ? NOMINATIVE[noun][3] : LOCATIVE[noun][category === "one" ? 0 : 1],
        );
        expect(pluralWord(number, noun, "pl", "acc"), `${number} temu`).toBe(
          category === "one" ? ACCUSATIVE_ONE[noun] : NOMINATIVE[noun][index],
        );
        expect(pluralWord(number, noun, "pl", "gen"), `z ${number}`).toBe(
          category === "one" || fraction ? GENITIVE[noun][0] : GENITIVE[noun][1],
        );
      }
    });
  }

  it("writes the number and the word as one piece", () => {
    expect(countOf(5, "bitwa", "pl")).toBe(`5${NBSP}bitew`);
    expect(countOf(1, "bitwa", "pl", "loc")).toBe(`1${NBSP}bitwie`);
    expect(countOf(5, "bitwa", "pl", "loc")).toBe(`5${NBSP}bitwach`);
    expect(countOf(1, "sesja", "pl", "acc")).toBe(`1${NBSP}sesję`);
    expect(countOf(2, "sesja", "pl", "acc")).toBe(`2${NBSP}sesje`);
    expect(countOf(5, "sesja", "pl", "acc")).toBe(`5${NBSP}sesji`);
    expect(countOf(6, "bitwa", "pl", "gen")).toBe(`6${NBSP}bitew`);
    expect(countOf(1.5, "bitwa", "pl")).toBe(`1,5${NBSP}bitwy`);
    expect(countOf(2.5, "bitwa", "pl")).toBe(`2,5${NBSP}bitwy`);
    expect(countOf(1_234, "bitwa", "pl")).toBe(`1${NBSP}234${NBSP}bitwy`);
  });
});

describe("English plural forms (spec 35 §4b)", () => {
  for (const noun of Object.keys(ENGLISH) as Noun[])
    it(`uses one and other for "${noun}"`, () => {
      for (const number of NUMBERS)
        for (const grammaticalCase of ["nom", "loc", "acc", "gen"] as const)
          expect(pluralWord(number, noun, "en", grammaticalCase), `${number}`).toBe(
            ENGLISH[noun][number === 1 ? 0 : 1],
          );
    });

  it("writes the number and the word as one piece", () => {
    expect(countOf(1, "bitwa", "en")).toBe(`1${NBSP}battle`);
    expect(countOf(1.5, "bitwa", "en")).toBe(`1.5${NBSP}battles`);
    expect(countOf(1_234, "sesja", "en")).toBe(`1,234${NBSP}sessions`);
  });
});

describe("random battles with their adjective (spec 36 B6)", () => {
  const WORDS = {
    one: "bitwa losowa",
    few: "bitwy losowe",
    many: "bitew losowych",
    other: "bitwy losowej",
  } as const;

  it.each(NUMBERS)("%s in Polish: the adjective agrees with the number", (count) => {
    const text = randomBattles(count, "pl");
    const number = count === 1.5 ? "1,5" : String(count);
    expect(text).toBe(`${number} ${WORDS[CATEGORY[count]]}`.replace(/ /g, NBSP));
  });

  it("in English: one random battle, otherwise random battles", () => {
    expect(randomBattles(1, "en")).toBe(`1${NBSP}random${NBSP}battle`);
    expect(randomBattles(6, "en")).toBe(`6${NBSP}random${NBSP}battles`);
    expect(randomBattles(0, "en")).toBe(`0${NBSP}random${NBSP}battles`);
  });

  it("groups thousands like every other number", () => {
    expect(randomBattles(1_234, "pl")).toBe(`1${NBSP}234${NBSP}bitwy${NBSP}losowe`);
  });
});

describe("short labels next to a number (spec 37 point 6)", () => {
  /** one / few / many in Polish, one / other in English. */
  const LABELS: Record<CountLabel, [string, string, string, string, string]> = {
    stored: ["bitwa w bazie", "bitwy w bazie", "bitew w bazie", "battle stored", "battles stored"],
    teamHits: [
      "trafienie w sojusznika",
      "trafienia w sojuszników",
      "trafień w sojuszników",
      "team hit",
      "team hits",
    ],
    explosionHits: [
      "trafienie eksplozją",
      "trafienia eksplozją",
      "trafień eksplozją",
      "explosion hit",
      "explosion hits",
    ],
    damage: ["obrażenie", "obrażenia", "obrażeń", "damage", "damage"],
    recalculated: ["przeliczona", "przeliczone", "przeliczonych", "recalculated", "recalculated"],
    notRandom: [
      "pominięta nielosowa",
      "pominięte nielosowe",
      "pominiętych nielosowych",
      "skipped non-random",
      "skipped non-random",
    ],
    withoutFile: ["bez pliku", "bez pliku", "bez pliku", "without a file", "without a file"],
    conflicts: ["konflikt", "konflikty", "konfliktów", "conflict", "conflicts"],
    partialRecords: [
      "niepełny zapis",
      "niepełne zapisy",
      "niepełnych zapisów",
      "partial record",
      "partial records",
    ],
    emptySessions: [
      "pusta sesja",
      "puste sesje",
      "pustych sesji",
      "empty session",
      "empty sessions",
    ],
    kills: ["zniszczenie", "zniszczenia", "zniszczeń", "destroyed", "destroyed"],
    survivors: ["ocalał", "ocalały", "ocalało", "survived", "survived"],
    points: ["pkt", "pkt", "pkt", "pt", "pts"],
    completed: ["ukończone", "ukończone", "ukończonych", "completed", "completed"],
    failed: ["nieudane", "nieudane", "nieudanych", "failed", "failed"],
    abandoned: ["porzucone", "porzucone", "porzuconych", "abandoned", "abandoned"],
  };

  it("covers every label", () => {
    expect([...COUNT_LABELS].sort()).toEqual(Object.keys(LABELS).sort());
  });

  it.each(Object.keys(LABELS) as CountLabel[])("declines %s with its number", (label) => {
    const [one, few, many, enOne, enOther] = LABELS[label];
    for (const count of NUMBERS) {
      if (!Number.isInteger(count)) continue;
      const word = { one, few, many, other: many }[CATEGORY[count]];
      expect(countLabel(count, label, "pl"), `${count}`).toBe(word);
      expect(countLabel(count, label, "en"), `${count}`).toBe(count === 1 ? enOne : enOther);
    }
    expect(countLabel(28_656, label, "pl")).toBe(many);
  });

  it("takes the plural after a dash (no number)", () => {
    expect(countLabel(null, "teamHits", "pl")).toBe("trafień w sojuszników");
    expect(countLabel(null, "teamHits", "en")).toBe("team hits");
  });
});
