/**
 * Days in words (spec 35 §4d): "dziś", "wczoraj", "przedwczoraj", then "17 listopada" (the
 * month in the genitive, Intl.DateTimeFormat), the year only when it is not this year. The day
 * ends at local midnight (calendar days, also across the clock changes). The pieces of a date
 * are joined by non-breaking spaces, so a date never breaks over two lines.
 */
import type { Language } from "../types";
import { NBSP, daysBetween } from "./format";

const locale = (language: Language) => (language === "pl" ? "pl-PL" : "en-GB");

function formatWords(timestamp: number, withYear: boolean, language: Language): string {
  return new Intl.DateTimeFormat(locale(language), {
    day: "numeric",
    month: "long",
    ...(withYear ? { year: "numeric" } : {}),
  })
    .format(new Date(timestamp))
    .replace(/\s+/g, NBSP);
}

function dateWords(timestamp: number, now: number, language: Language): string {
  const sameYear = new Date(timestamp).getFullYear() === new Date(now).getFullYear();
  return formatWords(timestamp, !sameYear, language);
}

/**
 * "17 listopada", and the year only when it is not this year (local calendar): a date that
 * stays true, for the plates and the thermogram of History and the Battle screen.
 */
export function dateInWords(timestamp: number, now: number, language: Language): string {
  return dateWords(timestamp, now, language);
}

/** "21 listopada 2026", always with the year: the card, a saved picture outlives the year. */
export function dateWithYear(timestamp: number, language: Language): string {
  return formatWords(timestamp, true, language);
}

/** "dziś", "wczoraj", "przedwczoraj" or "17 listopada" (EN: "today", "yesterday", a date). */
export function relativeDay(timestamp: number, now: number, language: Language): string {
  const days = daysBetween(timestamp, now);
  if (language === "pl") {
    if (days === 0) return "dziś";
    if (days === 1) return "wczoraj";
    if (days === 2) return "przedwczoraj";
  } else {
    if (days === 0) return "today";
    if (days === 1) return "yesterday";
  }
  return dateWords(timestamp, now, language);
}

/** "dzisiejsza sesja", "wczorajsza sesja", "przedwczorajsza sesja", else "sesja z 17 listopada". */
export function sessionDay(timestamp: number, now: number, language: Language): string {
  const days = daysBetween(timestamp, now);
  if (language === "pl") {
    if (days === 0) return "dzisiejsza sesja";
    if (days === 1) return "wczorajsza sesja";
    if (days === 2) return "przedwczorajsza sesja";
    return `sesja z${NBSP}${dateWords(timestamp, now, language)}`;
  }
  if (days === 0) return "today's session";
  if (days === 1) return "yesterday's session";
  return `the session of ${dateWords(timestamp, now, language)}`;
}

/** The part of the day by the local hour: 5–11 morning, 12–17 afternoon, 18–22 evening, else night. */
export function dayPart(timestamp: number, language: Language): string {
  const hour = new Date(timestamp).getHours();
  const part =
    hour >= 5 && hour < 12 ? 0 : hour >= 12 && hour < 18 ? 1 : hour >= 18 && hour < 23 ? 2 : 3;
  return (
    language === "pl"
      ? ["rano", "po południu", "wieczorem", "w nocy"]
      : ["in the morning", "in the afternoon", "in the evening", "at night"]
  )[part];
}

/** The first letter in capitals, for a phrase that opens a heading. */
export function capitalized(text: string): string {
  return text.charAt(0).toLocaleUpperCase() + text.slice(1);
}
