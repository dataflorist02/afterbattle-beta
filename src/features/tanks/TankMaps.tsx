/** The five maps with the highest average damage on a tank (spec 38, stage 5): each opens History. */
import { useLanguage } from "../../i18n/language";
import { heatAgainst, tempBar } from "../../lib/ember";
import { formatNumber } from "../../lib/format";
import { countOf } from "../../lib/plural";
import type { VehicleMapSummary } from "../../types";

const MAPS_SHOWN = 5;

export function TankMaps({
  maps,
  average,
  tank,
  onOpenBattles,
}: {
  /** The best first. */
  maps: readonly VehicleMapSummary[];
  average: number | null;
  /** The tank's short name. */
  tank: string;
  /** The battles on the tank, on one map or on all of them. */
  onOpenBattles: (map: VehicleMapSummary | null) => void;
}) {
  const { language, tr } = useLanguage();
  const name = (map: VehicleMapSummary) => map.mapName ?? map.mapKey;
  const [best] = maps;
  return (
    <section className="fact" aria-label={tr("navMaps")}>
      {best ? (
        <>
          <h2 className="column-title">
            <span className="map-best big big-44">{name(best)}</span>{" "}
            <span className="label">{tr("tankBestMap")}</span>
          </h2>
          {maps.slice(0, MAPS_SHOWN).map((map) => (
            <button
              key={map.mapKey}
              type="button"
              className="row-link"
              onClick={() => onOpenBattles(map)}
            >
              <span className="row-name">
                <span>{name(map)}</span>{" "}
                <span className="label-13 quiet">{countOf(map.battles, "bitwa", language)}</span>
              </span>{" "}
              <span className="big big-30">{formatNumber(map.averageDamage, language)}</span>
              <span className="map-line" aria-hidden="true">
                <span
                  style={{
                    width: `${Math.round((map.averageDamage / (best.averageDamage || 1)) * 1000) / 10}%`,
                    background: tempBar(heatAgainst(map.averageDamage, average)),
                  }}
                />
              </span>
            </button>
          ))}
        </>
      ) : (
        <p className="quiet">{tr("whereTooFew")}</p>
      )}
      <button type="button" className="act map-all" onClick={() => onOpenBattles(null)}>
        {tr("tankAllBattles", { tank })}
      </button>
    </section>
  );
}
