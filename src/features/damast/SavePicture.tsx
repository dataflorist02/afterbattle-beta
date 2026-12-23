/** The one filled action of a screen that saves a picture (a card, a blade), and its answer. */
import { useEffect, useState } from "react";
import { EmberFlash } from "../../components/Ember";
import { ErrorNote } from "../../components/layout";
import { prefersReducedMotion } from "../../lib/motion";

/** How long "Karta zapisana" stays next to the button. */
export const SAVED_MS = 4_000;

export function SavePicture({
  action,
  done,
  save,
}: {
  action: string;
  /** What to say once it is saved. */
  done: string;
  /** False when the player cancelled. */
  save: () => Promise<boolean>;
}) {
  const [saving, setSaving] = useState(false);
  // Grows with every saved picture: a new save starts a new flash (spec 35 P20).
  const [saved, setSaved] = useState(0);
  const [error, setError] = useState<string | undefined | null>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (saved === 0) return;
    setShown(true);
    const timer = setTimeout(() => setShown(false), SAVED_MS);
    return () => clearTimeout(timer);
  }, [saved]);
  const start = () => {
    setSaving(true);
    setShown(false);
    setError(null);
    save().then(
      (written) => {
        setSaving(false);
        if (written) setSaved((count) => count + 1);
      },
      (failure: { code?: string }) => {
        setSaving(false);
        setError(failure?.code);
      },
    );
  };
  return (
    <>
      {error !== null && <ErrorNote code={error} />}
      {/* The message left of the button: when it appears, the button stays where it is. */}
      <span className="saved" aria-live="polite">
        {shown ? done : ""}
        {shown && !prefersReducedMotion() && <EmberFlash key={saved} />}
      </span>
      <button type="button" className="cta" onClick={start} disabled={saving}>
        {action}
      </button>
    </>
  );
}
