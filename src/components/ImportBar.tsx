/** "Odczyt powtórek 1 250 z 2 013" in one line, with a way to stop (E3, spec 25 §5.1). */
import { useState } from "react";
import { api } from "../api";
import { useLanguage } from "../i18n/language";
import { formatNumber } from "../lib/format";
import type { ImportProgressEvent } from "../types";
import { ErrorNote } from "./layout";

export function ImportBar({ progress }: { progress: Pick<ImportProgressEvent, "done" | "total"> }) {
  const { language, tr } = useLanguage();
  const [error, setError] = useState<string | undefined | null>(null);
  const percent = progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;
  return (
    <>
      <div className="import-line">
        {/* Spec 36 B6: the label, then the count, as two elements. */}
        <span role="status">
          {tr("importProgress")}{" "}
          <span className="num">
            {tr("importProgressCount", {
              done: formatNumber(progress.done, language),
              total: formatNumber(progress.total, language),
            })}
          </span>
        </span>
        <div
          className="import-track"
          role="progressbar"
          aria-label={tr("importProgress")}
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div style={{ transform: `scaleX(${percent / 100})` }} />
        </div>
        <button
          type="button"
          className="act"
          onClick={() => {
            setError(null);
            api.cancelImport().catch((failure: { code?: string }) => setError(failure?.code));
          }}
        >
          {tr("importStop")}
        </button>
      </div>
      {error !== null && <ErrorNote code={error} />}
    </>
  );
}
