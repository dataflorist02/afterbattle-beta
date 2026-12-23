import type { VehicleTemperature } from "../types";
import { heatAgainst, type Heat } from "./ember";

export const MIN_TANK_BATTLES = 10;

/**
 * Temperature of a tank (spec 38, stage 5): its last 20 battles against the own average of the
 * last 100, the two numbers of its head on Tanks; none under 10 counted battles.
 */
export function tankHeat(tank: VehicleTemperature | undefined): Heat | null {
  if (!tank || tank.averageBattles < MIN_TANK_BATTLES) return null;
  return heatAgainst(tank.recentDamage, tank.averageDamage);
}
