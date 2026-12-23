import { Activity, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { api } from "../api";
import { LoadingScreen } from "../components/LoadingScreen";
import { VehicleNamesProvider } from "../components/TankName";
import { ErrorNote, HeadOutline, Screen, ScreenHead } from "../components/layout";
import { UpdateNotice, UpdatesProvider, useUpdates } from "../components/Updates";
import { UpdateWelcome, Welcome } from "../components/Welcome";
import { useAsync } from "../hooks/useAsync";
import { NBSP } from "../lib/format";
import { LOADING_DELAY_MS, hasSessions, importFraction, loadingNeeded } from "../lib/loading";
import { noteDataChanged, noteSnapshot } from "../lib/refreshLog";
import { startPage } from "../lib/start";
import { settleTravel, travel } from "../lib/viewTransition";
import { BattlePage } from "../pages/BattlePage";
import { GoalsPage } from "../pages/GoalsPage";
import { HistoryPage } from "../pages/HistoryPage";
import { OverviewPage } from "../pages/OverviewPage";
import { SessionPage } from "../pages/SessionPage";
import { SettingsPage } from "../pages/SettingsPage";
import { TanksPage } from "../pages/TanksPage";
import type { AppSnapshot, ImportProgressEvent } from "../types";
import { HowItWorksContext } from "../components/HelpLink";
import { useWindowBackground } from "../components/Ember";
import { LiveBackground } from "../features/live/LiveBackground";
import { LiveContext, LiveStore } from "../features/live/store";
import type { HowId } from "../lib/howItWorks";
import { isPublicBuild } from "./buildFlags";
import { DataVersionContext } from "./dataVersion";
import { Navigation, type Page } from "./Navigation";
import { TitleBar } from "./TitleBar";
import {
  finishEntrances,
  hasNumber,
  screenHero,
  screenPlate,
  sharedNumber,
  sharedPlate,
} from "./travellers";

export interface Route {
  /** The screen; with `battleId` the one the battle was opened from, kept behind it. */
  page: Page;
  battleId?: string;
  sessionId?: string;
  vehicleId?: number;
  /** Tanks opened on the mark of the tank (spec 38, stage 6). */
  view?: "mark";
  /** History opened with a map filter (from a Battle or Tank screen). */
  mapKey?: string;
  mapName?: string;
  /** "back": returning to a screen (from Battle); it reappears without entry motion. */
  entry?: "back";
  /** One visit of a screen: it stays the same while a battle is open over it. */
  visit?: number;
  /** Settings opened from a "?" (spec 33 §4): the "Jak to działa" entry to open. */
  how?: HowId;
}

/** The first-start card (RC-Start) or the update question for players from a beta. */
type Gate = "welcome" | "updates" | null;

export function App() {
  return (
    <UpdatesProvider>
      <AppContent />
    </UpdatesProvider>
  );
}

function AppContent() {
  // Spec 32 §4.1: the start screen is decided once, from the first snapshot; until then (and
  // after any choice in the navigation) the route is the one set here.
  const [chosen, setRoute] = useState<Route | null>(null);
  const [importProgress, setImportProgress] = useState<ImportProgressEvent | null>(null);
  const { state, reload } = useAsync(() => api.snapshot(), []);
  // Spec 33 §1: with the window in the background (the game in front) the hot spot stands still.
  useWindowBackground();

  useEffect(
    () =>
      api.onEvents((event) => {
        if (event.name === "import-progress") {
          setImportProgress(event.payload.finished ? null : event.payload);
          if (event.payload.finished) reload();
        } else {
          // Spec 36 A2: Diagnostics times the refresh from this event.
          if (event.name === "data-changed") noteDataChanged();
          reload();
        }
      }),
    [reload],
  );

  const visits = useRef(0);
  const visit = useCallback((next: Route) => {
    setRoute({ ...next, visit: ++visits.current });
    window.scrollTo?.(0, 0);
  }, []);
  const navigate = useCallback(
    (next: Route) => {
      settleTravel();
      visit(next);
    },
    [visit],
  );
  const openHow = useCallback((how: HowId) => navigate({ page: "settings", how }), [navigate]);
  /** History with its battles filtered by a tank, a map or both. */
  const openBattles = (filter: { vehicleId?: number; mapKey?: string; mapName?: string }) =>
    navigate({ page: "history", ...filter });
  const snapshot = state.status === "ready" ? state.data : null;
  // RC-Start (fixup after STOP 2): decided once per start. Without a game folder the welcome
  // card; a player coming from a beta (folder set, update question never answered) gets the
  // update question alone. Each stays until its button, then never again in this run.
  const { consent } = useUpdates();
  const [gate, setGate] = useState<Gate | undefined>(undefined);
  useEffect(() => {
    if (gate !== undefined || !snapshot) return;
    if (!snapshot.configured) setGate("welcome");
    else if (consent !== null) setGate(consent === "unasked" ? "updates" : null);
  }, [gate, snapshot, consent]);
  const route: Route = chosen ?? { page: snapshot ? startPage(snapshot, Date.now()) : "session" };
  useEffect(() => {
    if (snapshot && chosen === null) setRoute({ page: startPage(snapshot, Date.now()) });
  }, [snapshot, chosen]);
  // Spec 29 §2: each new snapshot (after a backend event or an action) is a new data version;
  // the pages reload with it in place. Derived while rendering, so pages see it with the snapshot.
  const [version, setVersion] = useState<{ of: AppSnapshot | null; value: number }>({
    of: null,
    value: 0,
  });
  if (snapshot && snapshot !== version.of) setVersion({ of: snapshot, value: version.value + 1 });
  useEffect(() => {
    if (snapshot) noteSnapshot();
  }, [snapshot]);
  // Spec 38, 2B: a new battle of the running session speeds the background up, on any screen.
  const [live] = useState(() => new LiveStore());
  const running = useRef<{ id: string; battles: number } | null>(null);
  useEffect(() => {
    if (!snapshot) return;
    const session = snapshot.activeSession;
    const next = session && { id: session.id, battles: session.battleCount };
    const last = running.current;
    running.current = next;
    if (last && next && last.id === next.id && next.battles > last.battles) live.push();
  }, [snapshot, live]);
  // Spec 38, 4C: the battle opened over a screen, and the way back to the same place of it.
  const shown = useRef(route);
  shown.current = route;
  const origin = useRef<{ element: Element | null; battleId: string; scroll: number } | null>(null);
  const showBattle = (battleId: string) => {
    setRoute({ ...shown.current, battleId, entry: undefined });
    window.scrollTo?.(0, 0);
  };
  /** `sessionId`: the session the screen shows, so the way back leads to it, not to a newer one. */
  const openBattle = (battleId: string, sessionId?: string) => {
    origin.current = { element: document.activeElement, battleId, scroll: window.scrollY };
    settleTravel();
    travel({
      from: { number: sharedNumber(battleId) },
      update: () => {
        if (sessionId) shown.current = { ...shown.current, sessionId };
        showBattle(battleId);
      },
      to: () => ({ number: screenHero("battle") }),
    });
  };
  const openNeighbour = (battleId: string) => {
    settleTravel();
    showBattle(battleId);
  };
  const closeBattle = () => {
    settleTravel();
    const { battleId } = shown.current;
    if (!battleId) return;
    travel({
      from: { number: hasNumber(battleId) ? screenHero("battle") : null },
      update: () => setRoute({ ...shown.current, battleId: undefined, entry: "back" }),
      to: () => ({ number: sharedNumber(battleId) }),
      back: true,
    });
  };
  const openSession = (sessionId: string) => navigate({ page: "session", sessionId });
  /** From the plate of an ended session; one that was never forged is forged on its screen. */
  const openPlate = (sessionId: string) => {
    settleTravel();
    travel({
      from: { number: sharedNumber(sessionId), plate: sharedPlate(sessionId) },
      update: () => visit({ page: "session", sessionId }),
      to: () => ({ number: screenHero("list"), plate: screenPlate() }),
    });
  };
  const lastBattle = useRef<string | undefined>(undefined);
  useLayoutEffect(() => {
    const left = lastBattle.current;
    lastBattle.current = route.battleId;
    const from = origin.current;
    if (route.battleId || route.entry !== "back" || !from || !left) return;
    origin.current = null;
    finishEntrances();
    window.scrollTo?.(0, from.scroll);
    // After "Poprzednia" or "Następna" the battle now left, when it has a place in the list.
    const row = left === from.battleId ? null : sharedNumber(left)?.closest("button");
    const element = row ?? from.element;
    if (element instanceof HTMLElement) element.focus({ preventScroll: true });
  }, [route.battleId, route.entry]);
  const progress =
    importProgress ??
    (snapshot?.sourceStatus.importProgress
      ? { ...snapshot.sourceStatus.importProgress, finished: false, cancelled: false }
      : null);
  // Spec 29 §5: the loading screen only when the start really takes time.
  const [late, setLate] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), LOADING_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);
  // Without sessions the history says whether any battle is stored; asked again with every new
  // snapshot, the last answer kept meanwhile (no flicker of the loading screen).
  const empty = useAsync(
    () =>
      snapshot === null || hasSessions(snapshot)
        ? Promise.resolve(false)
        : api
            .battleHistory({
              vehicleId: null,
              mapKey: null,
              dataQuality: "all",
              wn8Availability: "all",
              dateFrom: null,
              dateTo: null,
              cursor: null,
              pageSize: 1,
            })
            .then((page) => page.items.length === 0),
    [snapshot],
    { keepData: true },
  );
  const loading = loadingNeeded({
    starting: state.status === "loading",
    late,
    emptyDatabase: empty.state.status === "ready" && empty.state.data,
    importing: progress !== null,
  });

  const renderPage = (data: AppSnapshot) => {
    switch (route.page) {
      case "tanks":
        return (
          <TanksPage
            initialVehicleId={route.vehicleId}
            initialView={route.view}
            reading={{ enabled: data.sourceStatus.configured, progress }}
            onOpenBattle={(battleId) => openBattle(battleId)}
            onOpenBattles={openBattles}
            entranceMotion={route.entry !== "back"}
          />
        );
      case "goals":
        return <GoalsPage snapshot={data} onChanged={reload} />;
      case "history":
        return (
          <HistoryPage
            entranceMotion={route.entry !== "back"}
            initialVehicleId={route.vehicleId ?? null}
            initialMapKey={route.mapKey ?? null}
            initialMapName={route.mapName ?? null}
            initialTab={route.vehicleId || route.mapKey ? "battles" : "sessions"}
            snapshot={data}
            progress={progress}
            onOpenBattle={(battleId) => openBattle(battleId)}
            onOpenPlate={openPlate}
            onOpenSession={openSession}
            onOpenSettings={() => navigate({ page: "settings" })}
          />
        );
      case "settings":
        return <SettingsPage snapshot={data} onChanged={reload} openHow={route.how ?? null} />;
      case "overview":
        return (
          <OverviewPage
            snapshot={data}
            onOpenPlate={openPlate}
            onOpenSession={openSession}
            onOpenTank={(vehicleId) => navigate({ page: "tanks", vehicleId })}
            onOpenGoals={() => navigate({ page: "goals" })}
            onOpenTanks={() => navigate({ page: "tanks" })}
            onOpenBattle={(battleId) => openBattle(battleId)}
            onOpenSettings={() => navigate({ page: "settings" })}
          />
        );
      default:
        return (
          <SessionPage
            snapshot={data}
            sessionId={route.sessionId ?? null}
            progress={progress}
            enter={route.entry !== "back"}
            onChanged={reload}
            onOpenBattle={openBattle}
            onOpenMark={(vehicleId) => navigate({ page: "tanks", vehicleId, view: "mark" })}
            onOpenSettings={() => navigate({ page: "settings" })}
          />
        );
    }
  };

  if (gate && snapshot)
    return (
      <LiveContext.Provider value={live}>
        <TitleBar />
        {gate === "welcome" ? (
          <Welcome snapshot={snapshot} onChanged={reload} onDone={() => setGate(null)} />
        ) : (
          <UpdateWelcome onDone={() => setGate(null)} />
        )}
      </LiveContext.Provider>
    );

  return (
    <DataVersionContext.Provider value={version.value}>
      <LiveContext.Provider value={live}>
        <HowItWorksContext.Provider value={openHow}>
          <VehicleNamesProvider refreshKey={snapshot}>
            <TitleBar />
            <LoadingScreen needed={loading} fraction={importFraction(progress)} />
            <div className="shell">
              <Navigation
                page={route.page}
                onNavigate={(page) => navigate({ page })}
                publicBuild={isPublicBuild()}
                sessionRunning={Boolean(snapshot?.activeSession)}
              />
              <div className="workspace">
                <LiveBackground off={route.page === "settings"} />
                <main className="page">
                  {state.status === "loading" ? (
                    <Screen enter={false}>
                      <HeadOutline title={NBSP} />
                    </Screen>
                  ) : state.status === "error" ? (
                    <Screen>
                      <ScreenHead title="Afterbattle" />
                      <ErrorNote code={state.code} onRetry={reload} />
                    </Screen>
                  ) : (
                    <>
                      {route.battleId && (
                        <div className="screen" data-screen="battle" key={route.battleId}>
                          <BattlePage
                            battleId={route.battleId}
                            onBack={closeBattle}
                            onOpenBattle={openNeighbour}
                            onOpenMap={(mapKey, mapName) =>
                              openBattles({ mapKey, mapName: mapName ?? undefined })
                            }
                          />
                        </div>
                      )}
                      {/* The screen under a battle keeps its place, filters and loaded rows, and
                          does nothing meanwhile. */}
                      <Activity
                        mode={route.battleId ? "hidden" : "visible"}
                        key={`${route.page}|${route.visit ?? 0}`}
                      >
                        <div
                          className={
                            route.entry === "back" ||
                            route.page === "history" ||
                            route.page === "tanks"
                              ? "screen screen-still"
                              : "screen"
                          }
                          data-screen="list"
                        >
                          {renderPage(state.data)}
                        </div>
                      </Activity>
                    </>
                  )}
                </main>
                <UpdateNotice />
              </div>
            </div>
          </VehicleNamesProvider>
        </HowItWorksContext.Provider>
      </LiveContext.Provider>
    </DataVersionContext.Provider>
  );
}
