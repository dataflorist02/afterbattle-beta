import type { Language } from "../types";
import { translate } from "../i18n/legacy";
import { countOf } from "./plural";

/** "1 bitwa", "2 bitwy", "5 bitew" (spec 35 §4b: the one plural function). */
export function battleCountLabel(count: number, language: Language): string {
  return countOf(count, "bitwa", language);
}

const basename = (value: string) => value.split(/[\\/]/).pop() ?? "";
const VEHICLE_DISPLAY_NAME_MAX_LENGTH = 80;

export type VehicleDisplayName = string;

function readableWords(value: string): string | null {
  const words = value
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean)
    .map((word) => (/^[a-z]+$/.test(word) ? word[0].toUpperCase() + word.slice(1) : word));
  const result = words.join(" ").trim();
  return result ? result.slice(0, VEHICLE_DISPLAY_NAME_MAX_LENGTH).trim() || null : null;
}

export function vehicleDisplayName(
  source: { vehicleName?: string | null; tankName?: string | null; vehicleKey?: string | null },
  language: Language,
): VehicleDisplayName {
  const candidate =
    [source.vehicleName, source.tankName, source.vehicleKey].find((value) =>
      Boolean(value?.trim()),
    ) ?? null;
  if (candidate) {
    const safe = basename(candidate)
      .replace(/\.wotreplay$/i, "")
      .trim();
    const looksLikeIdentity =
      /^\d+$/.test(safe) ||
      /^[a-z0-9_-]+:[a-z0-9_.-]+$/i.test(safe) ||
      /^vehicle-\d+(?:-\d+)?$/i.test(safe);
    if (safe && !looksLikeIdentity && !/^\d{8}_\d{4}_/.test(safe)) {
      const withoutNationPrefix = safe.replace(/^[a-z]+-[a-z0-9]+_/i, "");
      const recognized =
        withoutNationPrefix === safe ? safe.replace(/^[a-z]\d+_/i, "") : withoutNationPrefix;
      const readable = readableWords(recognized);
      if (readable) return readable;
    }
  }
  return translate(language, "unknownVehicle");
}
