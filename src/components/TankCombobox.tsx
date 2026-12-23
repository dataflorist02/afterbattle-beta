/** The tanks in a combobox (spec 35 D17): on top the tanks played last, or the most. */
import { useMemo } from "react";
import { useLanguage } from "../i18n/language";
import { formatTier } from "../lib/format";
import { CLASS_KEYS } from "../lib/vehicleClass";
import type { VehicleClass } from "../types";
import { Combobox, type ComboboxLook, type Option } from "./Combobox";
import { useTankLabel } from "./TankName";
import { VehicleImage } from "./ui";

export interface TankChoice {
  vehicleId: number;
  vehicleKey: string | null;
  tankName: string | null;
  lastBattleAt: number | null;
  totalBattles?: number;
  tier?: number | null;
  vehicleClass?: { vehicleClass: VehicleClass | null };
}

export function TankCombobox({
  label,
  tanks,
  value,
  onChange,
  allLabel,
  look,
  order = "recent",
}: {
  label: string;
  tanks: readonly TankChoice[];
  value: number | null;
  onChange: (vehicleId: number | null) => void;
  /** The first option, for no filter (History). */
  allLabel?: string;
  look?: ComboboxLook;
  order?: "recent" | "battles";
}) {
  const { tr } = useLanguage();
  const tankLabel = useTankLabel();
  const options = useMemo<Option<number>[]>(() => {
    const rank = (tank: TankChoice) =>
      (order === "battles" ? tank.totalBattles : tank.lastBattleAt) ?? -Infinity;
    const sorted = [...tanks].sort((a, b) => rank(b) - rank(a) || 0);
    return [
      ...(allLabel ? [{ id: null, name: allLabel }] : []),
      ...sorted.map((tank) => {
        const kind = tank.vehicleClass?.vehicleClass;
        const key = kind && CLASS_KEYS[kind]?.[1];
        const name = tankLabel(tank.vehicleKey, tank.tankName).full;
        return {
          id: tank.vehicleId,
          name,
          icon: () => <VehicleImage vehicleKey={tank.vehicleKey} label={name} />,
          note: key ? `${tr(key)} ${formatTier(tank.tier) ?? ""}`.trim() : undefined,
        };
      }),
    ];
  }, [tanks, order, allLabel, tankLabel, tr]);
  return (
    <Combobox
      label={label}
      options={options}
      value={value}
      onChange={onChange}
      none={tr("comboNoTank")}
      search={tr("comboSearchTank")}
      look={look}
    />
  );
}
