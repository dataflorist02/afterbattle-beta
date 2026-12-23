import type { UiKey } from "../i18n/ui";
import type { VehicleClass } from "../types";

/** "ciężkie X" for a group, "ciężki X" for a tank. */
export const CLASS_KEYS: Partial<Record<VehicleClass, [group: UiKey, one: UiKey]>> = {
  light_tank: ["ovGroupLight", "ovClassLight"],
  medium_tank: ["ovGroupMedium", "ovClassMedium"],
  heavy_tank: ["ovGroupHeavy", "ovClassHeavy"],
  tank_destroyer: ["ovGroupTd", "ovClassTd"],
  spg: ["ovGroupSpg", "ovClassSpg"],
};
