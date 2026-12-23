/**
 * A tank against the players of its tier and class in the player's own battles (spec 32 §3 in
 * the layout of spec 38, stage 5): per metric the middle half of the players, their median, the
 * player's median as a dot and where it stands as a percentile. No single score and no judging
 * words (D20). The numbers of a row are read under the rows, by the pointer or the keyboard.
 */
import { useState } from "react";
import { api } from "../../api";
import { useDataVersion } from "../../app/dataVersion";
import { HelpLink } from "../../components/HelpLink";
import { useAsync } from "../../hooks/useAsync";
import type { UiKey } from "../../i18n/ui";
import { useLanguage } from "../../i18n/language";
import { formatNumber, formatPercentile, formatTier } from "../../lib/format";
import { CLASS_KEYS } from "../../lib/vehicleClass";
import type { Language, ReferenceMetric, ReferenceMetricKind, VehicleClass } from "../../types";

const MIN_TIER = 6;

/** The short name in a row, and the whole one with its unit for readers and the reading. */
const METRIC_KEYS: Record<ReferenceMetricKind, [row: UiKey, whole: UiKey]> = {
  damage: ["refMetricDamage", "refMetricDamage"],
  assist_radio_track: ["refRowAssist", "refMetricAssist"],
  spotted: ["refMetricSpotted", "refMetricSpotted"],
  kills: ["refMetricKills", "refMetricKills"],
  blocked: ["refRowBlocked", "refMetricBlocked"],
  life_time: ["refRowLifeTime", "refMetricLifeTime"],
  accuracy: ["refRowAccuracy", "refMetricAccuracy"],
};

/** Accuracy is background only: the player has none to compare. */
const own = (metric: ReferenceMetric) => (metric.metric === "accuracy" ? null : metric.ownMedian);

/** Whole numbers as on the other screens ("3 184"); small medians such as 1.5 keep a decimal. */
function number(value: number, language: Language): string {
  if (Math.abs(value) >= 10 || Number.isInteger(value)) return formatNumber(value, language);
  return new Intl.NumberFormat(language === "pl" ? "pl-PL" : "en-GB", {
    maximumFractionDigits: 1,
  }).format(value);
}

function MetricRow({
  metric,
  onRead,
}: {
  metric: ReferenceMetric;
  onRead: (metric: ReferenceMetric | null) => void;
}) {
  const { language, tr } = useLanguage();
  const [row, whole] = METRIC_KEYS[metric.metric];
  const mine = own(metric);
  const top = Math.max(metric.p90, mine ?? 0) * 1.1 || 1;
  const at = (value: number) => `${Math.min(100, Math.max(0, (value / top) * 100))}%`;
  const label =
    tr("refBarLabel", {
      label: tr(whole),
      from: number(metric.p25, language),
      to: number(metric.p75, language),
      median: number(metric.median, language),
      p90: number(metric.p90, language),
    }) + (mine === null ? "" : tr("refBarLabelOwn", { value: number(mine, language) }));
  return (
    <div
      className="players-row"
      role="img"
      tabIndex={0}
      aria-label={label}
      onPointerEnter={() => onRead(metric)}
      onPointerLeave={() => onRead(null)}
      onFocus={() => onRead(metric)}
      onBlur={() => onRead(null)}
    >
      <span className="players-name">{tr(row)}</span>
      <span className="players-track">
        <span
          className="players-half"
          style={{ left: at(metric.p25), width: `calc(${at(metric.p75)} - ${at(metric.p25)})` }}
        />
        <span className="players-median" style={{ left: at(metric.median) }} />
        {mine !== null && (
          <span className="players-own" data-kind={metric.metric} style={{ left: at(mine) }} />
        )}
      </span>
      {mine !== null && metric.ownPosition !== null ? (
        <span className="big big-30">{formatPercentile(metric.ownPosition, language)}</span>
      ) : (
        <span className="label-13 quiet">
          {metric.metric === "accuracy" && tr("refBackgroundOnly")}
        </span>
      )}
    </div>
  );
}

export function TankPlayers({
  tier,
  vehicleClass,
}: {
  tier: number | null;
  vehicleClass: VehicleClass;
}) {
  const { language, tr } = useLanguage();
  const version = useDataVersion();
  const [read, setRead] = useState<ReferenceMetric | null>(null);
  const { state } = useAsync(() => api.referenceTables(), [], {
    keepData: true,
    refreshKey: version,
  });
  const group = CLASS_KEYS[vehicleClass]?.[0];
  const shownTier = formatTier(tier);
  const data = state.status === "ready" ? state.data : null;
  const cell =
    data?.cells.find((item) => item.tier === tier && item.vehicleClass === vehicleClass) ?? null;
  const metrics = cell && cell.level !== "count_only" ? cell.metrics : [];
  const measured = metrics.some((metric) => own(metric) !== null);
  const damage = metrics.find((metric) => metric.metric === "damage")?.ownPosition ?? null;
  const known = tier !== null && shownTier !== null && group !== undefined;
  const groupName = known ? tr(group, { tier: shownTier }) : null;
  const reading = read && metrics.includes(read) ? read : null;
  const note = !known
    ? tr("refNoCell")
    : tier < MIN_TIER
      ? tr("refLowTier")
      : !data
        ? null
        : metrics.length === 0
          ? tr("refTooFew", { count: cell?.population ?? 0 })
          : [
              cell?.level === "approximate" && tr("refApproximate", { count: cell.population }),
              !measured && tr("refOwnTooFew", { count: cell?.ownBattles ?? 0 }),
            ].filter(Boolean);
  const notes = typeof note === "string" ? [note] : (note ?? []);
  const shown = known && tier >= MIN_TIER ? metrics : [];
  return (
    <section className="fact" aria-label={tr("refTitle")}>
      <h2 className="column-title">
        {shown.length > 0 && damage !== null ? (
          <>
            <span className="big big-44">{formatPercentile(damage, language)}</span>{" "}
            <span className="label">{tr("tankPercentile")}</span>{" "}
            <span className="quiet">{groupName}</span>
          </>
        ) : (
          <>
            <span className="label">{tr("tankPlayers")}</span>{" "}
            <span className="quiet">{groupName}</span>
          </>
        )}
        <HelpLink entry="players" />
      </h2>
      {notes.map((text) => (
        <p key={String(text)} className="quiet">
          {text}
        </p>
      ))}
      {shown.map((metric) => (
        <MetricRow key={metric.metric} metric={metric} onRead={setRead} />
      ))}
      {shown.length > 0 && (
        <div className="players-foot label-13">
          <ul className="players-legend" aria-label={tr("refLegend")}>
            {(
              [
                ["own", "refLegendOwn"],
                ["median", "refLegendMedian"],
                ["half", "refLegendRange"],
              ] as const
            )
              .filter(([sign]) => sign !== "own" || measured)
              .map(([sign, text]) => (
                <li key={sign}>
                  <span className={`players-sign-${sign}`} aria-hidden="true" />
                  {tr(text)}
                </li>
              ))}
          </ul>
          <span className="players-reading">
            {reading &&
              [
                tr(METRIC_KEYS[reading.metric][1]),
                own(reading) !== null &&
                  tr("refRowOwn", { value: number(own(reading) ?? 0, language) }),
                tr("refRowPlayers", { value: number(reading.median, language) }),
              ]
                .filter(Boolean)
                .join(", ")}
          </span>
        </div>
      )}
    </section>
  );
}
