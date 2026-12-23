/**
 * Choosing the game folder (hotfix 1.0.0-beta.3): detection with its results, and the manual
 * choice through the system folder picker. The chosen path goes to the backend unchanged; it
 * normalizes and checks it and answers with a specific error. The actions and the folders found
 * stand apart, so a screen puts each where it belongs.
 */
import { useState } from "react";
import { api } from "../api";
import { clearGameImages } from "../hooks/useGameImage";
import { useLanguage } from "../i18n/language";

/** Runs an action and reports its failure code (or the `done` notice) to the page. */
export type RunAction = (action: () => Promise<unknown>, done?: string) => void;

export interface GameFolderChoice {
  /** `null` until the detection has run. */
  folders: string[] | null;
  detect: () => void;
  pick: () => void;
  use: (folder: string) => void;
}

export function useGameFolder(run: RunAction): GameFolderChoice {
  const { language, tr } = useLanguage();
  const [folders, setFolders] = useState<string[] | null>(null);
  const use = (folder: string) =>
    run(() => {
      clearGameImages();
      return api.configureLocal(folder, language);
    }, tr("settingsSaved"));
  return {
    folders,
    use,
    detect: () => run(() => api.detectInstallations().then(setFolders)),
    pick: () =>
      void api.pickGameFolder(tr("gameFolderPickTitle")).then(
        (chosen) => {
          if (chosen !== null) use(chosen);
        },
        (failure: unknown) => run(() => Promise.reject(failure)),
      ),
  };
}

export function GameFolderActions({
  choice,
  manualLabel,
}: {
  choice: GameFolderChoice;
  manualLabel: string;
}) {
  const { tr } = useLanguage();
  return (
    <div className="setting-actions">
      <button type="button" className="act" onClick={choice.detect}>
        {tr("settingsDetect")}
      </button>
      <button type="button" className="act" onClick={choice.pick}>
        {manualLabel}
      </button>
    </div>
  );
}

/** What the detection found: each folder with its own action, or that there is none. */
export function FoundFolders({ choice }: { choice: GameFolderChoice }) {
  const { tr } = useLanguage();
  if (choice.folders === null) return null;
  if (choice.folders.length === 0)
    return <p className="setting-state">{tr("gameFolderNotFound")}</p>;
  return (
    <ul className="found-folders">
      {choice.folders.map((folder) => (
        <li key={folder}>
          <span className="setting-path">{folder}</span>
          <button type="button" className="act" onClick={() => choice.use(folder)}>
            {tr("settingsUse")}
          </button>
        </li>
      ))}
    </ul>
  );
}
