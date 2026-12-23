/** A screen without a single battle (spec 38, stage 3): one sentence and reading the replays. */
import { useState } from "react";
import { api } from "../api";
import { useLanguage } from "../i18n/language";
import { ErrorNote, ScreenState } from "./layout";

export function ReadReplays({ text, enabled }: { text: string; enabled: boolean }) {
  const { tr } = useLanguage();
  const [error, setError] = useState<string | undefined | null>(null);
  return (
    <>
      {error !== null && <ErrorNote code={error} />}
      <ScreenState
        text={text}
        action={
          <button
            type="button"
            className="cta"
            disabled={!enabled}
            onClick={() => {
              setError(null);
              api.startImport().catch((failure: { code?: string }) => setError(failure?.code));
            }}
          >
            {tr("settingsImportStart")}
          </button>
        }
      />
    </>
  );
}
