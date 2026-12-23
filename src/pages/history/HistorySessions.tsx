/** History → Sessions: the year's count, the thermogram and the plates of ended sessions. */
import { useMemo, useState, type ReactNode } from "react";
import { api } from "../../api";
import { useDataVersion } from "../../app/dataVersion";
import { ErrorNote, ScreenHead, ScreenState } from "../../components/layout";
import { TabPanel } from "../../components/TitleTabs";
import { DamastTile, warmestSession, type Plated } from "../../features/damast/DamastTile";
import { Thermogram } from "../../features/damast/Thermogram";
import { damastStats } from "../../features/damast/stats";
import { useAsync } from "../../hooks/useAsync";
import { useLanguage } from "../../i18n/language";
import { startOfYear } from "../../lib/dates";
import { formatNumber, formatTenths } from "../../lib/format";
import { USUAL_PERCENT } from "../../lib/ember";
import { pluralWord } from "../../lib/plural";
import type { DamastSession, DamastSessionCursor } from "../../types";

/** The thermogram's sessions; later pages are as long. */
export const THERMO_SESSIONS = 60;
/** Three rows of four plates; "Pokaż starsze" adds as many. */
const PLATES = 12;

const plated = (sessions: readonly DamastSession[]): Plated[] =>
  sessions
    .map((damast) => ({ damast, stats: damastStats(damast) }))
    .filter((item) => item.stats.count > 0);

export function HistorySessions({
  title,
  onOpenPlate,
  onOpenSession,
}: {
  title: ReactNode;
  /** From its plate: the plate and the average go along (spec 38, 4C). */
  onOpenPlate: (sessionId: string) => void;
  onOpenSession: (sessionId: string) => void;
}) {
  const { language, tr } = useLanguage();
  const version = useDataVersion();
  const { state, reload } = useAsync(
    async () => {
      const [{ totals }, page] = await Promise.all([
        api.historyTotals(null, null, startOfYear(Date.now())),
        api.damastSessions(null, THERMO_SESSIONS),
      ]);
      return { totals, page };
    },
    [],
    { keepData: true, refreshKey: version },
  );
  // Pages loaded with "Pokaż starsze" stay below a refreshed first page.
  const [older, setOlder] = useState<{
    items: DamastSession[];
    next: DamastSessionCursor | null;
  } | null>(null);
  const [olderError, setOlderError] = useState<string | undefined | null>(null);
  const [count, setCount] = useState(PLATES);
  const data = state.status === "ready" ? state.data : null;
  const recent = useMemo(() => plated(data?.page.items ?? []), [data]);
  const all = useMemo(() => {
    const seen = new Set(recent.map((item) => item.damast.session.id));
    return [
      ...recent,
      ...plated(older?.items ?? []).filter((item) => !seen.has(item.damast.session.id)),
    ];
  }, [recent, older]);

  if (!data)
    return (
      <>
        <ScreenHead title={title} outline={state.status === "error" ? 0 : 3} />
        <TabPanel name="history" value="sessions">
          {state.status === "error" ? (
            <ErrorNote code={state.code} onRetry={reload} />
          ) : (
            <div aria-hidden="true">
              <span className="outline outline-thermo" />
              <div className="plates plates-outline">
                {Array.from({ length: 4 }, (_, index) => (
                  <span key={index} className="outline outline-plate" />
                ))}
              </div>
            </div>
          )}
        </TabPanel>
      </>
    );
  if (all.length === 0)
    return (
      <>
        <ScreenHead title={title} />
        <TabPanel name="history" value="sessions">
          <ScreenState text={tr("sessionsEmpty")} />
        </TabPanel>
      </>
    );

  const { totals, page } = data;
  const next = older ? older.next : page.nextCursor;
  const shown = all.slice(0, count);
  const warmest = warmestSession(shown);
  const warmer = recent.filter((item) => (item.stats.heat?.change ?? 0) >= USUAL_PERCENT).length;
  const showOlder = () => {
    setOlderError(null);
    if (count < all.length || !next) {
      setCount(count + PLATES);
      return;
    }
    api.damastSessions(next, THERMO_SESSIONS).then(
      (more) => {
        setOlder({ items: [...(older?.items ?? []), ...more.items], next: more.nextCursor });
        setCount(count + PLATES);
      },
      (error: { code?: string }) => setOlderError(error?.code),
    );
  };
  return (
    <>
      <ScreenHead
        title={title}
        hero={{
          value: formatNumber(totals.sessions, language),
          label: tr("historyInYear", { what: pluralWord(totals.sessions, "sesja", language) }),
        }}
        numbers={[
          {
            value: formatTenths(
              totals.sessions > 0 ? totals.battles / totals.sessions : null,
              language,
            ),
            label: tr("historyPerSession"),
          },
          { value: formatNumber(totals.averageDamage, language), label: tr("figureDamage") },
          {
            value: tr("figureOf", { value: warmer, count: recent.length }),
            label: tr("historyWarmer"),
          },
        ]}
      />
      <TabPanel name="history" value="sessions">
        <Thermogram sessions={recent} onOpen={onOpenSession} />
        <ul className="plates">
          {shown.map((item) => (
            <li key={item.damast.session.id}>
              <DamastTile
                item={item}
                hot={item.damast.session.id === warmest}
                onOpen={() => onOpenPlate(item.damast.session.id)}
              />
            </li>
          ))}
        </ul>
        {olderError !== null && <ErrorNote code={olderError} />}
        {(count < all.length || next) && (
          <button type="button" className="act" onClick={showOlder}>
            {tr("showOlder")}
          </button>
        )}
      </TabPanel>
    </>
  );
}
