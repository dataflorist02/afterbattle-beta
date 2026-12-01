import { Fragment } from "react";
import type { ReactNode } from "react";
import { useLanguage } from "../i18n/language";
import type { UiKey } from "../i18n/ui";
import { BrandMark } from "../components/BrandMark";
import { Icon } from "../components/Icon";

export type Page = "overview" | "session" | "tanks" | "goals" | "history" | "maps" | "settings";

/** The rail's icons from the one set (spec 35 P12). */
const icons: Record<Page, ReactNode> = {
  overview: <Icon name="overview" />,
  session: <Icon name="session" />,
  tanks: <Icon name="tanks" />,
  goals: <Icon name="goals" />,
  history: <Icon name="history" />,
  maps: <Icon name="maps" />,
  settings: <Icon name="settings" />,
};

const labels: Record<Page, UiKey> = {
  overview: "navOverview",
  session: "navSession",
  tanks: "navTanks",
  goals: "navGoals",
  history: "navHistory",
  maps: "navMaps",
  settings: "navSettings",
};

export function Navigation({
  page,
  onNavigate,
  publicBuild,
  sessionRunning = false,
}: {
  page: Page;
  onNavigate: (page: Page) => void;
  publicBuild: boolean;
  /** Spec 33 §3: a still ember dot by Session while a session runs (not a hot spot). */
  sessionRunning?: boolean;
}) {
  const { tr } = useLanguage();
  const item = (target: Page) => {
    const running = target === "session" && sessionRunning;
    return (
      <Fragment key={target}>
        <button
          type="button"
          className="rail-link"
          aria-current={page === target ? "page" : undefined}
          aria-describedby={running ? "rail-session-running" : undefined}
          onClick={() => onNavigate(target)}
        >
          <span className="rail-icon">
            {icons[target]}
            {running && <span className="rail-ember" aria-hidden="true" />}
          </span>
          {tr(labels[target])}
        </button>
        {running && (
          <span id="rail-session-running" className="visually-hidden">
            {tr("navSessionRunning")}
          </span>
        )}
      </Fragment>
    );
  };
  return (
    <nav className="rail" aria-label={tr("mainNavigation")}>
      <div className="rail-logo" aria-hidden="true">
        <BrandMark variant="icon" size={40} />
      </div>
      {(["overview", "session", "tanks", "goals", "history"] as const).map(item)}
      {!publicBuild && (
        <button
          type="button"
          className="rail-link"
          aria-disabled="true"
          title={tr("navMapsLater")}
          aria-describedby="maps-later"
        >
          <span className="rail-icon">{icons.maps}</span>
          {tr("navMaps")}
          <span id="maps-later" className="visually-hidden">
            {tr("navMapsLater")}
          </span>
        </button>
      )}
      <div className="rail-spacer" />
      {item("settings")}
    </nav>
  );
}
