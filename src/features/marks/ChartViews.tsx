/** The two charts of a tank: its damage or its mark. They stand where a chart has its title. */
import { useLanguage } from "../../i18n/language";

export type ChartView = "damage" | "mark";

export interface ViewSwitch {
  view: ChartView;
  onView: (view: ChartView) => void;
}

export function ChartViews({ view, onView }: ViewSwitch) {
  const { tr } = useLanguage();
  return (
    <div role="group" aria-label={tr("chartViews")} className="chart-views">
      {(["damage", "mark"] as const).map((value) => (
        <button
          key={value}
          type="button"
          className="lead"
          aria-pressed={value === view}
          onClick={() => onView(value)}
        >
          {tr(value === "damage" ? "tankChart" : "markView")}
        </button>
      ))}
    </div>
  );
}
