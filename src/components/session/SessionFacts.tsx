/**
 * The facts under a session's title (spec 36 B6): its hours, its random battles and, from three
 * battles, its temperature. Three separate elements in a row, no sentence. A session of one
 * battle has one hour, not a range.
 */
import { Facts } from "../ui";
import { useLanguage } from "../../i18n/language";
import { heatProps, type Heat } from "../../lib/ember";
import { formatTime } from "../../lib/format";
import { randomBattles } from "../../lib/plural";
import type { Language, Session } from "../../types";
import { TEMPERATURE_KEYS } from "../Ember";

/** "22:40–23:31", or "22:40" for one battle (or when both ends read the same). */
export function sessionHours(session: Session, language: Language): string {
  const from = formatTime(session.startedAt, language);
  if (session.analyzedBattleCount <= 1) return from;
  const to = formatTime(session.lastBattleAt ?? session.endedAt ?? session.startedAt, language);
  return to === from ? from : `${from}–${to}`;
}

export function SessionFacts({
  session,
  heat,
  id,
}: {
  session: Session;
  heat: Heat | null;
  /** Lets a summary reference point at the battles (spec 30 §8). */
  id?: string;
}) {
  const { language, tr } = useLanguage();
  return (
    <Facts id={id}>
      <span className="session-hours">{sessionHours(session, language)}</span>
      <span>{randomBattles(session.analyzedBattleCount, language)}</span>
      {heat && (
        <span className="session-temp">
          <span className="temp-dot temp-mark" aria-hidden="true" {...heatProps(heat)} />
          {tr(TEMPERATURE_KEYS[heat.temperature])}
        </span>
      )}
    </Facts>
  );
}
