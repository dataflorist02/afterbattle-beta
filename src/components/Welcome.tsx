/**
 * The first start (spec 38, stage 3): the skeleton of every screen on the live background, with
 * the logo where the navigation will stand. Two rows as in Settings: the game folder and the
 * update check, each saved at once; "Zaczynamy" waits for the folder. Players coming from a beta
 * see the update question alone (spec 32 §5.1: asked once). The form of address is not asked
 * since spec 37: no text on screen uses it.
 */
import { useState } from "react";
import type { ReactNode } from "react";
import { LiveBackground } from "../features/live/LiveBackground";
import { useLiveTemperature } from "../features/live/store";
import { useLanguage } from "../i18n/language";
import type { AppSnapshot } from "../types";
import { BrandMark } from "./BrandMark";
import {
  FoundFolders,
  GameFolderActions,
  useGameFolder,
  type RunAction,
} from "./GameFolderActions";
import { ErrorNote, Screen, ScreenHead } from "./layout";
import { Setting } from "./Setting";
import { useUpdates } from "./Updates";

/** The update check: nothing is chosen until the player answers. */
function UpdateQuestion() {
  const { consent, answer } = useUpdates();
  const { tr } = useLanguage();
  return (
    <Setting label={tr("updateAskTitle")} description={tr("updateAskText")}>
      {(
        [
          [true, "updateAskYes", "on"],
          [false, "updateAskNo", "off"],
        ] as const
      ).map(([enabled, label, value]) => (
        <button
          key={label}
          type="button"
          className="choice"
          aria-pressed={consent === value}
          onClick={() => answer(enabled)}
        >
          {tr(label)}
        </button>
      ))}
    </Setting>
  );
}

function Start({
  title,
  lead,
  children,
  action,
  ready,
  onDone,
}: {
  title: string;
  lead: string;
  children: ReactNode;
  action: string;
  ready: boolean;
  onDone: () => void;
}) {
  useLiveTemperature(null, "none");
  return (
    <div className="shell">
      <div className="rail">
        <div className="rail-logo" aria-hidden="true">
          <BrandMark variant="icon" size={40} />
        </div>
      </div>
      <div className="workspace">
        <LiveBackground off={false} />
        <main className="page">
          <Screen>
            <ScreenHead title={title} />
            <p className="start-lead">{lead}</p>
            <div className="settings">{children}</div>
            <div className="start-action">
              <button type="button" className="cta" disabled={!ready} onClick={onDone}>
                {action}
              </button>
            </div>
          </Screen>
        </main>
      </div>
    </div>
  );
}

export function Welcome({
  snapshot,
  onChanged,
  onDone,
}: {
  snapshot: AppSnapshot;
  onChanged: () => void;
  onDone: () => void;
}) {
  const { tr } = useLanguage();
  const [error, setError] = useState<string | undefined | null>(null);
  const run: RunAction = (action) => {
    setError(null);
    action().then(onChanged, (failure: { code?: string }) => setError(failure?.code));
  };
  const choice = useGameFolder(run);
  const configured = snapshot.configured;
  return (
    <Start
      title={tr("welcomeTitle")}
      lead={tr("welcomeLead")}
      action={tr("welcomeStart")}
      ready={configured}
      onDone={onDone}
    >
      <Setting
        label={tr("settingsGame")}
        description={
          configured ? (
            <span className="setting-path">{snapshot.sourceStatus.gameRootDisplay}</span>
          ) : (
            tr("firstRunText")
          )
        }
        below={
          <>
            {!configured && <p className="setting-state">{tr("firstRunHint")}</p>}
            {!configured && <FoundFolders choice={choice} />}
            {error !== null && <ErrorNote code={error} />}
          </>
        }
      >
        <GameFolderActions
          choice={choice}
          manualLabel={tr(configured ? "settingsPickOther" : "firstRunPick")}
        />
      </Setting>
      <UpdateQuestion />
    </Start>
  );
}

/** Players coming from a beta: the update question alone (spec 32 §5.1). */
export function UpdateWelcome({ onDone }: { onDone: () => void }) {
  const { consent } = useUpdates();
  const { tr } = useLanguage();
  return (
    <Start
      title={tr("welcomeUpdatesTitle")}
      lead={tr("welcomeUpdatesLead")}
      action={tr("welcomeNext")}
      ready={consent === "on" || consent === "off"}
      onDone={onDone}
    >
      <UpdateQuestion />
    </Start>
  );
}
