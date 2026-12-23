/**
 * Mocked Tauri IPC for screenshots outside the app (spec 25 §8): synthetic data only, no game
 * graphics (images answer empty, so placeholders are drawn). The state comes from the URL:
 * `?state=ready|loading|empty|error|noxvm|few|many|firstrun|ask|update` (`many`: 30 session
 * battles and 200 history rows, for the render-time measurement of E5-flare §7; `firstrun`: no
 * game folder yet, detection finds one synthetic folder — hotfix 1.0.0-beta.3; `ask`: the update
 * question; `update`: a found update — spec 32 §5; `ended`: the last session has ended, so Session
 * shows its Damast plate — spec 35 P6, the README picture). `&battles=N` gives the session N
 * battles (spec 38, 2C: 0 to 30 of them on the screen).
 */
import * as fx from "../test/fixtures";

type Handler = (args: Record<string, unknown>) => unknown;

const params = new URLSearchParams(window.location.search);
const state = params.get("state") ?? "ready";
/** No stored battle has the percent of a mark. */
const UNREAD = params.has("unread");
const BATTLES = params.has("battles") ? Number(params.get("battles")) : null;
/** State "ended": when the ended session of the README picture started. */
const ENDED_AT = fx.NOW - 3 * 3_600_000;
const never = new Promise(() => {});
const fail = (code: string) => Promise.reject(JSON.stringify({ code, message: code }));

/** The session of the screens, with as many battles as the address asks for. */
function session(overrides: Parameters<typeof fx.session>[0] = {}) {
  return fx.session({
    ...(BATTLES === null ? {} : { battleCount: BATTLES, analyzedBattleCount: BATTLES }),
    ...overrides,
  });
}

function snapshot() {
  if (state === "firstrun") {
    const base = fx.snapshot({ activeSession: null, recentSessions: [], configured: false });
    return {
      ...base,
      sourceStatus: { ...base.sourceStatus, configured: false, gameRootDisplay: null },
    };
  }
  if (state === "empty") return fx.snapshot({ activeSession: null, recentSessions: [] });
  if (state === "noxvm")
    return fx.snapshot({ advancedStatus: { xvmEnabled: false, xvmLastUpdatedAt: null } });
  if (state === "few") return fx.snapshot({ activeChallenge: null });
  if (state === "ended")
    return fx.snapshot({
      activeSession: null,
      recentSessions: [session({ id: "session-0", status: "ended", startedAt: ENDED_AT })],
    });
  return fx.snapshot({
    activeChallenge: state === "ready" ? fx.activeChallenge() : null,
    activeSession: session(),
    recentSessions: [
      session(),
      fx.session({ id: "session-0", status: "ended", startedAt: fx.NOW - 24 * 3_600_000 }),
    ],
  });
}

/** A won battle of 7:10 that agrees with `fx.battleTimeline()`; the row's own damage and tank. */
function syntheticBattle(battleId: string) {
  const index = Number(/\d+$/.exec(battleId)?.[0] ?? 4);
  const detail = fx.battleDetail();
  const wn8 = detail.wn8;
  return fx.battleDetail({
    view: {
      battle: fx.battle(index, {
        arenaId: battleId,
        outcome: "victory",
        assist: 244,
        survived: false,
        durationSeconds: 430,
      }),
      feedback: [],
    },
    healthRemaining: 0,
    mostDamageInTeam: false,
    teams:
      state === "few" || detail.teams === null
        ? null
        : { ...detail.teams, own: { ...detail.teams.own, kills: 15, survivors: 4 } },
    wn8: state === "noxvm" ? { ...wn8, state: "unavailable", value: null } : wn8,
    previousBattleId: index > 1 ? `battle-${index - 1}` : null,
    nextBattleId: `battle-${index + 1}`,
  });
}

/** The tank's cell plus a few more, so the Overview grid shows values and a collecting cell. */
function referenceGrid() {
  const tables = fx.referenceTables();
  const [cell] = tables.cells;
  const at = (
    tier: number,
    vehicleClass: (typeof cell)["vehicleClass"],
    ownBattles: number,
    position: number,
  ) => ({
    ...cell,
    tier,
    vehicleClass,
    ownBattles,
    metrics: cell.metrics.map((metric) =>
      metric.metric === "damage" ? { ...metric, ownPosition: position } : metric,
    ),
  });
  return {
    ...tables,
    cells: [
      ...tables.cells,
      at(10, "heavy_tank", 96, 78.2),
      at(11, "medium_tank", 54, 71.4),
      at(10, "light_tank", 40, 83.1),
      at(9, "medium_tank", 22, 49.2),
      {
        ...cell,
        tier: 6,
        vehicleClass: "light_tank" as const,
        level: "count_only" as const,
        population: 120,
        ownBattles: 4,
        metrics: [],
      },
    ],
  };
}

const handlers: Record<string, Handler> = {
  get_snapshot: () => snapshot(),
  get_session_summary: (args) => {
    const plate = fx.damastSessions(6).find((item) => item.session.id === args.sessionId);
    if (plate) return { ...fx.summary(9, plate.averageDamage), session: plate.session };
    const summary =
      BATTLES !== null
        ? fx.summary(BATTLES)
        : state === "few"
          ? fx.summary(2, 2400)
          : state === "many"
            ? fx.summary(30)
            : fx.summary();
    return state === "ended"
      ? {
          ...summary,
          session: { ...summary.session, id: "session-0", status: "ended", startedAt: ENDED_AT },
        }
      : summary;
  },
  get_session_story: () =>
    state === "few"
      ? fx.sessionStory({ headline: { kind: "neutral", percent: null, battles: 2 }, moments: [] })
      : fx.sessionStory(),
  get_recap: (args) =>
    args.kind === "battle"
      ? fx.battleRecap()
      : args.kind === "week"
        ? fx.weekRecap(state === "few" ? 6 : 39)
        : state === "few"
          ? { ...fx.sessionRecap(), facts: fx.sessionRecap().facts.slice(0, 1) }
          : fx.sessionRecap(),
  get_map_record: () => fx.mapRecord(),
  // A-1 (spec 32 §2): "few" shows the state with too little background.
  get_reference_tables: () =>
    state === "few"
      ? fx.referenceTables({ level: "count_only", population: 120 })
      : referenceGrid(),
  get_weekly_report: () =>
    state === "few"
      ? fx.weeklyReport({ battles: 6, confidence: "too_few", goals: [], wn8: null })
      : state === "empty"
        ? fx.weeklyReport({ battles: 0, confidence: "too_few", goals: [], indicators: [] })
        : state === "noxvm"
          ? fx.weeklyReport({ wn8: null })
          : fx.weeklyReport(),
  get_session_baseline_comparison: () => (state === "few" ? fx.comparison(12) : fx.comparison()),
  // Spec 38, stage 4: one battle with its timeline; "few" is one without it.
  get_battle_view: (args) => syntheticBattle(args.battleId as string),
  get_battle_timeline: () => (state === "few" ? null : fx.battleTimeline()),
  get_state_odds: () => fx.stateOdds(),
  // Spec 38, stage 7: the blade of a year.
  get_blade_years: () => (state === "empty" ? [] : [2026, 2025]),
  get_year_blade: (args) => fx.yearBlade(args.year as number, state === "few" ? 22 : undefined),
  export_year_blade: () => false,
  // Spec 38, stage 6: Marks of Excellence.
  get_moe: () => (UNREAD ? { ready: false, tanks: [] } : fx.moe()),
  get_moe_vehicle: () => (UNREAD ? [] : state === "few" ? fx.moeBattles(5) : fx.moeBattles()),
  get_moe_session: () =>
    state === "few"
      ? null
      : { vehicleId: 102, vehicleKey: "synth-s02_bravo", tankName: "Bravo", change: 2 },
  get_moe_battle: (args) =>
    state === "few" ? null : { ...fx.moeBattles()[59], battleId: args.battleId },
  get_recent_totals: () =>
    state === "empty"
      ? fx.recentTotals(0)
      : state === "few"
        ? fx.recentTotals(9)
        : fx.recentTotals(100, state !== "noxvm"),
  get_history_totals: (args) =>
    state === "empty"
      ? fx.historyTotals([])
      : fx.historyTotals(
          fx.historyPage(state === "many" ? 200 : 12).items,
          state !== "noxvm",
          args.vehicleId === null && args.mapKey === null ? 684 : 38,
        ),
  get_vehicle_history_overview: () => {
    const tanks = fx.overview(state === "empty" ? 0 : 3);
    // The usual damage of each tank: Battle compares its own with it.
    for (const tank of tanks.vehicles) tank.averageDamage = 1_850;
    return tanks;
  },
  get_vehicle_baseline: () => (state === "few" ? fx.vehicleBaseline(1) : fx.vehicleBaseline()),
  get_vehicle_temperatures: () =>
    state === "few"
      ? []
      : [
          fx.vehicleTemperature(101, 2940),
          fx.vehicleTemperature(102, 2702),
          fx.vehicleTemperature(103, 2000),
        ],
  get_vehicle_history_report: () => fx.vehicleReport(state === "few" ? 0 : 6),
  get_vehicle_form: () => fx.vehicleForm(state === "few" ? 5 : 200),
  // Overview asks for the last 100 battles of all tanks (spec 32 §4.2).
  get_performance_trends: (args) =>
    args.vehicleId === null && args.range === "last100"
      ? fx.overviewTrends(state !== "noxvm")
      : state === "few"
        ? fx.trends(1)
        : fx.trends(),
  get_battle_history_page: () =>
    state === "empty"
      ? { items: [], nextCursor: null }
      : fx.historyPage(state === "many" ? 200 : 12),
  // Spec 34: Damast plates of ended sessions; the cache is empty, so the window draws them.
  get_damast_session: (args) => {
    const id = args.sessionId as string;
    // A plate opened from History is the same plate on Session.
    const listed = fx.damastSessions(6).find((item) => item.session.id === id);
    if (listed) return listed;
    const damast = BATTLES === null ? fx.damastSession(id) : fx.damastOf(id, BATTLES);
    // The README picture (state "ended"): the plate's session starts when the screen's does.
    return state === "ended"
      ? { ...damast, session: { ...damast.session, startedAt: ENDED_AT } }
      : damast;
  },
  get_damast_sessions: (args) => {
    const all = state === "empty" ? [] : fx.damastSessions(state === "many" ? 200 : 6);
    const cursor = args.cursor as { sessionId: string } | null;
    const from = cursor ? all.findIndex((item) => item.session.id === cursor.sessionId) + 1 : 0;
    const limit = args.limit as number;
    return fx.damastPage(all.slice(from, from + limit), from + limit < all.length);
  },
  get_damast_tile: (args) => tiles.get(args.key as string) ?? new ArrayBuffer(0),
  export_damast_card: () => false,
  get_challenge_suggestions: () => ({ suggestions: [], unavailableReason: null }),
  get_challenge_history: () => ({ items: [], nextOffset: null }),
  get_vehicle_class_catalog_status: () => ({ vehicleCount: 1270, sourceVersion: "synthetic" }),
  get_expected_values_status: () => fx.snapshot().wn8Presentation.expectedValues,
  get_diagnostics: () =>
    JSON.stringify({
      database: {
        battles: 1_017,
        sessions: 151,
        sizeBytes: 24 * 1024 * 1024,
        rebuildReport: { recalculated: 1_017, notRandom: 188, withoutReplay: 3, conflicts: 0 },
      },
    }),
  get_attempts_conversion_session_report: () =>
    state === "few"
      ? fx.attemptsReport(2, { shots: 14, hits: 9, penetrations: 7, explosions: 0, damage: 4_800 })
      : fx.attemptsReport(),
  get_attempts_conversion_recent_report: () => fx.attemptsReport(),
  // Screenshots never show names from the game: the readable code stands in for them.
  get_vehicle_names: () => ({ language: null, names: {} }),
  get_game_image: () => new ArrayBuffer(0),
  detect_wot_installations: () => [String.raw`D:\Games\World_of_Tanks_EU`],
  // Spec 32 §5: the first run (and "ask") shows the consent question, "update" a found version.
  get_update_consent: () =>
    state === "firstrun" || state === "ask" ? "unasked" : state === "update" ? "on" : "off",
  set_update_consent: (args) => (args.enabled ? "on" : "off"),
  check_for_update: () =>
    state === "update"
      ? {
          version: "1.0.1",
          notes: "Poprawki odświeżania Sesji i porównania na ekranie Czołg.",
        }
      : null,
};

/** The plates drawn since the page opened, as the app keeps them in its data folder. */
const tiles = new Map<string, ArrayBuffer>();

async function invoke(
  command: string,
  args: Record<string, unknown> = {},
  options: { headers?: Record<string, string> } = {},
) {
  if (command === "put_damast_tile") {
    const bytes = args as unknown as Uint8Array;
    tiles.set(options.headers?.["x-damast-key"] ?? "", new Uint8Array(bytes).buffer);
    return undefined;
  }
  if (command.startsWith("plugin:event|")) return 0;
  if (state === "loading" && command !== "get_snapshot") return never;
  if (state === "error" && command !== "get_snapshot" && command !== "get_game_image")
    return fail("database_error");
  const handler = handlers[command];
  return handler ? handler(args) : undefined;
}

let callbackId = 0;
Object.assign(window as unknown as Record<string, unknown>, {
  __TAURI_INTERNALS__: {
    invoke,
    transformCallback: () => ++callbackId,
    unregisterCallback: () => undefined,
  },
  __TAURI_EVENT_PLUGIN_INTERNALS__: { unregisterListener: () => undefined },
});
