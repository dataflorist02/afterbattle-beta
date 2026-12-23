/**
 * Settings → O aplikacji → "Jak to działa" (spec 33 §4): short entries that open on a click, the
 * one place that explains how the app counts. A "?" next to a number opens its entry here. The
 * last entry holds what the app measured itself (Diagnostyka).
 */
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useLanguage } from "../i18n/language";
import { howItWorks, type HowId } from "../lib/howItWorks";

type EntryId = HowId | "diagnostics";

export function HowItWorks({
  minutes,
  initial = null,
  diagnostics,
}: {
  minutes: number;
  initial?: HowId | null;
  diagnostics: ReactNode;
}) {
  const { tr } = useLanguage();
  const [open, setOpen] = useState<ReadonlySet<EntryId>>(() => new Set(initial ? [initial] : []));
  // Opened from a "?" on a screen: the entry is open and in view.
  useEffect(() => {
    if (!initial) return;
    setOpen((current) => new Set([...current, initial]));
    document.getElementById(`how-${initial}`)?.scrollIntoView?.({ block: "center" });
  }, [initial]);
  const toggle = (id: EntryId) =>
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const entries: { id: EntryId; title: string; body: ReactNode }[] = [
    ...howItWorks(minutes).map((entry) => ({
      id: entry.id,
      title: tr(entry.title),
      body: entry.paragraphs.map((paragraph) => (
        <p key={paragraph.key}>{tr(paragraph.key, paragraph.params)}</p>
      )),
    })),
    { id: "diagnostics", title: tr("settingsDiagnostics"), body: diagnostics },
  ];
  return (
    <section className="how" aria-labelledby="how-h">
      <h2 id="how-h" className="setting-label">
        {tr("howTitle")}
      </h2>
      {entries.map((entry) => {
        const expanded = open.has(entry.id);
        return (
          <div key={entry.id} id={`how-${entry.id}`} className="how-entry">
            <h3 className="how-heading">
              <button
                type="button"
                className="how-toggle"
                aria-expanded={expanded}
                aria-controls={`how-${entry.id}-body`}
                onClick={() => toggle(entry.id)}
              >
                {entry.title}
                <span className="how-sign" aria-hidden="true" />
              </button>
            </h3>
            {/* Spec 35 D18: the body opens and closes on a transition that can turn back. */}
            <div
              id={`how-${entry.id}-body`}
              className="how-body"
              data-open={expanded}
              inert={!expanded}
              aria-hidden={expanded ? undefined : true}
            >
              <div className="how-body-inner">{entry.body}</div>
            </div>
          </div>
        );
      })}
    </section>
  );
}
