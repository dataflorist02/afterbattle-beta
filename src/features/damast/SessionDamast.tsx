/**
 * Damast at the end of a session (spec 34 §3, spec 38 2C): the plate on the full width, forged
 * once after the session has ended (never during it), and saving the card. The battles under it
 * are the screen's own row; how the plate is made is in Settings → "Jak to działa".
 */
import { useMemo } from "react";
import { useAsync } from "../../hooks/useAsync";
import { useLanguage } from "../../i18n/language";
import type { DamastSession } from "../../types";
import { cardText, saveCard } from "./card";
import { DamastPlate } from "./DamastPlate";
import { SavePicture } from "./SavePicture";
import type { DamastStats } from "./stats";
import { hasTile, knownTile, plateTile, tileKey } from "./tiles";

/** The plate's height on Session: a cut of the pattern field at the width's scale. */
export const SESSION_PLATE_HEIGHT = 290;
/** The background dims first, then the plate is forged (spec 38, 2C). */
export const SESSION_FORGE_DELAY_MS = 900;

export function SessionPlate({ stats }: { stats: DamastStats }) {
  const { tr } = useLanguage();
  const key = tileKey(stats.plate);
  // Forged once: a plate whose tile is already kept was forged before and is shown finished.
  const kept = useAsync(() => hasTile(stats.plate), [key]);
  // Spec 38, 4C: a plate that comes from a list stands at once, first as its small picture.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const picture = useMemo(() => knownTile(stats.plate), [key]);
  if (picture === null && kept.state.status !== "ready")
    return (
      <div
        className="damast-plate skeleton-area"
        data-state="waiting"
        aria-hidden="true"
        style={{ height: `${SESSION_PLATE_HEIGHT}px` }}
      />
    );
  return (
    <DamastPlate
      plate={stats.plate}
      forge={picture === null && kept.state.status === "ready" && !kept.state.data}
      picture={picture}
      delay={SESSION_FORGE_DELAY_MS}
      label={tr("damastPlate")}
      height={SESSION_PLATE_HEIGHT}
      // The tile is kept once the plate stands: from now on it is "forged".
      onReady={() => void plateTile(stats.plate)}
    />
  );
}

/** The one filled action of an ended session: the card as a picture. */
export function SaveCard({ damast, stats }: { damast: DamastSession; stats: DamastStats }) {
  const { language, tr } = useLanguage();
  return (
    <SavePicture
      action={tr("damastSaveCard")}
      done={tr("damastSaved")}
      save={() => saveCard(damast, stats, cardText(damast, stats, language, tr))}
    />
  );
}
