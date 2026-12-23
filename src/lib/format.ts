import type { Language } from "../types";

/** Group every number ("3 184"), also in Polish where CLDR skips 4-digit numbers. */
// The TypeScript DOM library still types useGrouping as boolean; browsers accept "always".
const ALWAYS = "always" as unknown as boolean;

const locale = (language: Language) => (language === "pl" ? "pl-PL" : "en-GB");

/** Joins a number and its unit so a line never breaks between them (spec 35 D12). */
export const NBSP = String.fromCharCode(0xa0);

/** Whole number with a non-breaking thin grouping, e.g. "3 184". */
export function formatNumber(value: number | null | undefined, language: Language): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat(locale(language), {
    maximumFractionDigits: 0,
    useGrouping: ALWAYS,
  }).format(Math.round(value));
}

/** "6,7": one decimal place, for a mean of small numbers. */
export function formatTenths(value: number | null | undefined, language: Language): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat(locale(language), {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
    useGrouping: ALWAYS,
  }).format(value);
}

export function formatPercent(value: number | null | undefined, language: Language): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return `${new Intl.NumberFormat(locale(language), {
    maximumFractionDigits: 0,
    useGrouping: ALWAYS,
  }).format(Math.round(value))}%`;
}

/** A signed whole percent with a real minus: "+31%", "−53%", "0%". */
export function signedPercent(percent: number): string {
  const sign = percent > 0 ? "+" : percent < 0 ? "\u2212" : "";
  return `${sign}${Math.abs(percent)}%`;
}

/** A signed whole number with a real minus: "+31", "−18", "0"; "…" for none. */
export function signedNumber(value: number | null, language: Language): string {
  if (value === null) return "…";
  const sign = value > 0 ? "+" : value < 0 ? "\u2212" : "";
  return `${sign}${formatNumber(Math.abs(value), language)}`;
}

const ordinals = new Intl.PluralRules("en-GB", { type: "ordinal" });
const ENDINGS: Partial<Record<Intl.LDMLPluralRule, string>> = { one: "st", two: "nd", few: "rd" };

/** A percentile as an ordinal: "84." in Polish, "84th" in English. */
export function formatPercentile(position: number, language: Language): string {
  const value = Math.round(position);
  return language === "pl" ? `${value}.` : `${value}${ENDINGS[ordinals.select(value)] ?? "th"}`;
}

/** Thousands with one decimal, e.g. "21,7 tys." / "21.7k". */
export function formatThousands(value: number | null | undefined, language: Language): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const thousands = new Intl.NumberFormat(locale(language), {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
    useGrouping: ALWAYS,
  }).format(value / 1000);
  return language === "pl" ? `${thousands}${NBSP}tys.` : `${thousands}k`;
}

const ROMAN_TIERS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];

/** Vehicle tier 1..11 as the game writes it ("X"), or null when unknown or out of range. */
export function formatTier(tier: number | null | undefined): string | null {
  if (tier === null || tier === undefined || !Number.isInteger(tier)) return null;
  return ROMAN_TIERS[tier - 1] ?? null;
}

export function formatTime(timestamp: number, language: Language): string {
  return new Intl.DateTimeFormat(locale(language), { hour: "2-digit", minute: "2-digit" }).format(
    new Date(timestamp),
  );
}

export function formatDuration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || seconds < 0) return "—";
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}

/** A measured time for Diagnostics: "120 ms" below a second, "3,3 s" from one. */
export function formatElapsed(ms: number | null | undefined, language: Language): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms) || ms < 0) return "—";
  if (ms < 1000) return `${Math.round(ms)}${NBSP}ms`;
  const seconds = new Intl.NumberFormat(locale(language), {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
    useGrouping: ALWAYS,
  }).format(ms / 1000);
  return `${seconds}${NBSP}s`;
}

/** Calendar days between two moments in local time (0 = same day). */
export function daysBetween(earlier: number, later: number): number {
  const start = new Date(earlier);
  const end = new Date(later);
  const day = (value: Date) => Date.UTC(value.getFullYear(), value.getMonth(), value.getDate());
  return Math.round((day(end) - day(start)) / 86_400_000);
}

/** Signed relative change in whole percent, or null when there is no baseline. */
export function relativeChange(current: number | null, baseline: number | null): number | null {
  if (current === null || baseline === null || baseline === 0) return null;
  return Math.round(((current - baseline) / baseline) * 100);
}
