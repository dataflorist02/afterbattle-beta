import { translate } from "../../i18n/legacy";
import { battleCountLabel } from "../../lib/presentation";
import type { BattlePaceSummary, Language } from "../../types";

const paceParts = [
  ["obvious", "paceObviousCount", "obviousSteamrolls"],
  ["borderline", "paceBorderlineCount", "borderlineSteamrolls"],
  ["standard", "paceStandardCount", "standardBattles"],
  ["unknown", "paceUnknownCount", "unknownBattles"],
] as const;

/**
 * Battle pace of a session (E5-ui §3): one summary line and a small horizontal split. Every part
 * has its name and count in words next to the bar, so color is never the only carrier.
 */
export function BattlePaceSummaryPanel({
  summary,
  language,
}: {
  summary: BattlePaceSummary;
  language: Language;
}) {
  const oneSided = summary.obviousSteamrolls + summary.borderlineSteamrolls;
  const partial = summary.classifiedBattles < summary.totalBattles;
  let line: string;
  if (summary.totalBattles === 0) line = translate(language, "paceNoBattles");
  else if (summary.classifiedBattles === 0)
    line = translate(language, "paceUnavailableCount", {
      battles: battleCountLabel(summary.unknownBattles, language),
    });
  else
    line = translate(
      language,
      oneSided > 0
        ? partial
          ? "paceLinePartial"
          : "paceLineFull"
        : partial
          ? "paceLinePartialNone"
          : "paceLineNone",
      { oneSided, total: partial ? summary.classifiedBattles : summary.totalBattles },
    );
  return (
    <section className="panel pace" aria-labelledby="pace-h">
      <h2 id="pace-h" className="section-title">
        {translate(language, "paceTitle")}
      </h2>
      <p className="pace-line">{line}</p>
      {summary.totalBattles > 0 && (
        <>
          <div
            className="pace-bar"
            role="img"
            aria-label={translate(language, "paceBarLabel", {
              obvious: summary.obviousSteamrolls,
              borderline: summary.borderlineSteamrolls,
              standard: summary.standardBattles,
              unknown: summary.unknownBattles,
            })}
          >
            {paceParts.map(([part, , field]) =>
              summary[field] > 0 ? (
                <div
                  key={part}
                  className={`pace-part pace-${part}`}
                  style={{ flexGrow: summary[field] }}
                />
              ) : null,
            )}
          </div>
          <ul className="pace-legend">
            {paceParts.map(([part, label, field]) => (
              <li key={part}>
                <span className={`pace-swatch pace-${part}`} aria-hidden="true" />
                <span>{translate(language, label)}</span>{" "}
                <span className="num">{summary[field]}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
