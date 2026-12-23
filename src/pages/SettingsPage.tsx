/**
 * Settings (spec 38, stage 3): the groups are the title, every option is a row with its name, one
 * line and its control, on the ground itself. The live background is off here.
 */
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { api } from "../api";
import { useDataVersion } from "../app/dataVersion";
import { DiagnosticsLines, withInterface } from "../components/DiagnosticsLines";
import { EmberFlash } from "../components/Ember";
import {
  FoundFolders,
  GameFolderActions,
  useGameFolder,
  type RunAction,
} from "../components/GameFolderActions";
import { HowItWorks } from "../components/HowItWorks";
import { ErrorNote, Screen, ScreenHead } from "../components/layout";
import { Setting, Switch } from "../components/Setting";
import { TabPanel, TitleTabs } from "../components/TitleTabs";
import { Dialog, Facts, SegmentedControl } from "../components/ui";
import { RELEASES_URL, useUpdates } from "../components/Updates";
import { useAsync, type AsyncState } from "../hooks/useAsync";
import { clearGameImages } from "../hooks/useGameImage";
import { useLanguage } from "../i18n/language";
import { dateInWords } from "../lib/dates";
import { NBSP, formatNumber } from "../lib/format";
import type { HowId } from "../lib/howItWorks";
import { SAVED_SHOW_MS, prefersReducedMotion } from "../lib/motion";
import { countLabel, pluralWord, type CountLabel } from "../lib/plural";
import { APP_VERSION } from "../release";
import type { AppSnapshot, Language } from "../types";

type Group = "game" | "you" | "data" | "privacy" | "about";

interface RebuildNumbers {
  recalculated: number;
  notRandom: number;
  withoutReplay: number;
  conflicts: number;
  skippedPartial: number;
  skippedEmptySessions: number;
}

interface StoredNumbers {
  battles: number;
  sessions: number;
  megabytes: number;
}

/** The limits of the backend (`Database::update_preferences`), in minutes. */
const MINUTES_MIN = 15;
const MINUTES_MAX = 240;
const MEGABYTE = 1024 * 1024;

interface Report {
  database?: {
    battles?: number;
    sessions?: number;
    sizeBytes?: number;
    rebuildReport?: Record<string, unknown> | null;
  };
}

function parsed(diagnostics: string): Report {
  try {
    return JSON.parse(diagnostics) as Report;
  } catch {
    return {};
  }
}

/** The rebuild report lives in the diagnostic report (E2); shown here in words. */
export function rebuildNumbers(diagnostics: string): RebuildNumbers | null {
  const report = parsed(diagnostics).database?.rebuildReport;
  if (!report) return null;
  const pick = (camel: string, snake: string) =>
    Number((report[camel] ?? report[snake]) as number | undefined) || 0;
  return {
    recalculated: pick("recalculated", "recalculated"),
    notRandom: pick("notRandom", "not_random"),
    withoutReplay: pick("withoutReplay", "without_replay"),
    conflicts: pick("conflicts", "conflicts"),
    skippedPartial: pick("skippedPartial", "skipped_partial"),
    skippedEmptySessions: pick("skippedEmptySessions", "skipped_empty_sessions"),
  };
}

/** What the database holds; a file is never "0 MB". */
function storedNumbers(diagnostics: string): StoredNumbers | null {
  const { battles, sessions, sizeBytes } = parsed(diagnostics).database ?? {};
  if (battles === undefined || sessions === undefined || sizeBytes === undefined) return null;
  return { battles, sessions, megabytes: Math.max(1, Math.round(sizeBytes / MEGABYTE)) };
}

/** Spec 36 B6: a label, then numbers with their short labels, each its own element. */
function Counts({
  label,
  counts,
}: {
  label: string;
  counts: [label: CountLabel, value: number][];
}) {
  const { language } = useLanguage();
  return (
    <Facts className="setting-state">
      <span>{label}</span>
      {counts.map(([name, value]) => (
        <span key={name} className="fact-count">
          <span className="num">{formatNumber(value, language)}</span>{" "}
          {countLabel(value, name, language)}
        </span>
      ))}
    </Facts>
  );
}

function GameGroup({ snapshot, run }: { snapshot: AppSnapshot; run: RunAction }) {
  const { tr } = useLanguage();
  const folder = useGameFolder(run);
  const status = snapshot.sourceStatus;
  return (
    <>
      <Setting
        label={tr("settingsGame")}
        description={
          status.gameRootDisplay ? (
            <span className="setting-path">{status.gameRootDisplay}</span>
          ) : (
            tr("settingsGameNone")
          )
        }
        below={<FoundFolders choice={folder} />}
      >
        <GameFolderActions
          choice={folder}
          manualLabel={tr(status.gameRootDisplay ? "settingsPickOther" : "settingsPick")}
        />
      </Setting>
      {status.configured && (
        <Setting
          label={tr("settingsSaving")}
          description={tr(status.paused ? "settingsSavingPaused" : "settingsSavingDesc")}
        >
          <Switch
            label={tr("settingsSaving")}
            checked={!status.paused}
            onChange={(on) => run(() => (on ? api.resume() : api.pause()))}
          />
        </Setting>
      )}
    </>
  );
}

/** "Po 60 minutach bez bitwy" with "Zmień"; the number is typed in its place. */
function SessionEnd({ minutes, onSave }: { minutes: number; onSave: (minutes: number) => void }) {
  const { tr } = useLanguage();
  const [typed, setTyped] = useState<string | null>(null);
  const change = useRef<HTMLButtonElement>(null);
  const returning = useRef(false);
  // After the keyboard closes the field, the focus stands on what opened it.
  useEffect(() => {
    if (typed !== null || !returning.current) return;
    returning.current = false;
    change.current?.focus();
  }, [typed]);
  const close = (save: boolean, byKeyboard: boolean) => {
    if (typed === null) return;
    const value = typed.trim() === "" ? NaN : Number(typed);
    returning.current = byKeyboard;
    setTyped(null);
    const allowed = Number.isInteger(value) && value >= MINUTES_MIN && value <= MINUTES_MAX;
    if (save && allowed && value !== minutes) onSave(value);
  };
  return (
    <Setting
      label={tr("settingsInactivity")}
      description={tr("settingsInactivityDesc", { minutes })}
    >
      {typed === null ? (
        <button
          ref={change}
          type="button"
          className="act"
          onClick={() => setTyped(String(minutes))}
        >
          {tr("settingsChange")}
        </button>
      ) : (
        <input
          type="number"
          className="setting-number"
          aria-label={tr("settingsInactivityField")}
          min={MINUTES_MIN}
          max={MINUTES_MAX}
          autoFocus
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          onBlur={() => close(true, false)}
          onKeyDown={(event) => {
            if (event.key !== "Enter" && event.key !== "Escape") return;
            event.preventDefault();
            close(event.key === "Enter", true);
          }}
        />
      )}
    </Setting>
  );
}

function DataNumbers({ report }: { report: AsyncState<string> }) {
  const { language, tr } = useLanguage();
  if (report.status === "loading")
    return (
      <div className="head-numbers" aria-hidden="true">
        {[0, 1, 2].map((index) => (
          <span key={index} className="outline outline-number" />
        ))}
      </div>
    );
  const stored = report.status === "ready" ? storedNumbers(report.data) : null;
  if (!stored) return null;
  const numbers: [value: string, label: string][] = [
    [formatNumber(stored.battles, language), countLabel(stored.battles, "stored", language)],
    [formatNumber(stored.sessions, language), pluralWord(stored.sessions, "sesja", language)],
    [`${formatNumber(stored.megabytes, language)}${NBSP}MB`, tr("settingsOnDisk")],
  ];
  return (
    <div className="head-numbers">
      {numbers.map(([value, label]) => (
        <div key={label}>
          <span className="big big-52">{value}</span>
          <span className="label-13">{label}</span>
        </div>
      ))}
    </div>
  );
}

function DataGroup({
  snapshot,
  report,
  run,
}: {
  snapshot: AppSnapshot;
  report: AsyncState<string>;
  run: RunAction;
}) {
  const { language, tr } = useLanguage();
  // Spec 36 A3: every query follows the data version, this one too (kept on screen meanwhile).
  const catalog = useAsync(() => api.vehicleClassCatalogStatus(), [], {
    refreshKey: useDataVersion(),
  });
  const rebuild = report.status === "ready" ? rebuildNumbers(report.data) : null;
  const expected = snapshot.wn8Presentation.expectedValues;
  const xvmOn = snapshot.advancedStatus.xvmEnabled;
  const wn8 = !xvmOn
    ? tr("settingsWn8Off")
    : [
        expected.sourceVersion
          ? tr("settingsWn8Version", {
              // The version is the day of the file (`strict_date` in expected_values.rs).
              day: dateInWords(
                new Date(`${expected.sourceVersion}T12:00:00`).getTime(),
                Date.now(),
                language,
              ),
            })
          : tr("settingsWn8None"),
        tr("settingsWn8Desc"),
      ].join(" ");
  return (
    <>
      <DataNumbers report={report} />
      <Setting
        label={tr("settingsImport")}
        description={tr("settingsImportDesc")}
        below={
          rebuild && (
            <>
              <Counts
                label={tr("settingsRebuild")}
                counts={[
                  ["recalculated", rebuild.recalculated],
                  ["notRandom", rebuild.notRandom],
                  ["withoutFile", rebuild.withoutReplay],
                  ["conflicts", rebuild.conflicts],
                ]}
              />
              {(rebuild.skippedPartial > 0 || rebuild.skippedEmptySessions > 0) && (
                <Counts
                  label={tr("settingsRebuildSkipped")}
                  counts={[
                    ["partialRecords", rebuild.skippedPartial],
                    ["emptySessions", rebuild.skippedEmptySessions],
                  ]}
                />
              )}
            </>
          )
        }
      >
        <button
          type="button"
          className="act"
          disabled={!snapshot.sourceStatus.configured}
          onClick={() => run(() => api.startImport())}
        >
          {tr("settingsImportStart")}
        </button>
      </Setting>
      <Setting
        label={tr("settingsWn8")}
        description={wn8}
        below={
          xvmOn &&
          expected.sourceVersion && (
            <Facts className="setting-state">
              <span>{tr("settingsWn8Vehicles", { count: expected.vehicleCount ?? 0 })}</span>
              {expected.skippedRowCount ? (
                <span>{tr("settingsWn8Skipped", { count: expected.skippedRowCount })}</span>
              ) : null}
            </Facts>
          )
        }
      >
        {xvmOn && (
          <button
            type="button"
            className="act"
            onClick={() => run(() => api.refreshExpectedValues())}
          >
            {tr("settingsWn8Refresh")}
          </button>
        )}
        <Switch
          label={tr("settingsWn8")}
          checked={xvmOn}
          onChange={(on) => run(() => api.setXvmEnabled(on))}
        />
      </Setting>
      <Setting
        label={tr("settingsCatalog")}
        description={tr("settingsCatalogDesc")}
        below={
          <p className="setting-state">
            {catalog.state.status === "ready" && catalog.state.data.vehicleCount
              ? tr("settingsCatalogReady", {
                  version: catalog.state.data.sourceVersion ?? "—",
                  count: catalog.state.data.vehicleCount,
                })
              : tr("settingsCatalogMissing")}
          </p>
        }
      />
    </>
  );
}

function DeleteDialog({ onClose, onDelete }: { onClose: () => void; onDelete: () => void }) {
  const { tr } = useLanguage();
  const [typed, setTyped] = useState("");
  return (
    <Dialog title={tr("deleteAll")} onClose={onClose}>
      <p className="muted">{tr("deleteAllText", { word: tr("deleteWord") })}</p>
      <input
        type="text"
        aria-label={tr("deleteWord")}
        value={typed}
        onChange={(event) => setTyped(event.target.value)}
      />
      <div className="actions">
        <button type="button" className="button" onClick={onClose}>
          {tr("cancel")}
        </button>
        <button
          type="button"
          className="button button-primary"
          disabled={typed.trim() !== tr("deleteWord")}
          onClick={onDelete}
        >
          {tr("deleteAll")}
        </button>
      </div>
    </Dialog>
  );
}

function PrivacyGroup({ run }: { run: RunAction }) {
  const { tr } = useLanguage();
  const updates = useUpdates();
  const [deleting, setDeleting] = useState(false);
  return (
    <>
      <Setting
        label={tr("settingsPrivacyStays")}
        description={tr("settingsPrivacyStaysDesc")}
        below={
          <>
            <p className="setting-state">{tr("privacyImages")}</p>
            <p className="setting-state">{tr("privacyNames")}</p>
          </>
        }
      />
      <Setting label={tr("settingsUpdates")} description={tr("settingsUpdatesDesc")}>
        <Switch
          label={tr("settingsUpdates")}
          checked={updates.consent === "on"}
          disabled={updates.consent === null}
          onChange={updates.answer}
        />
      </Setting>
      <Setting label={tr("deleteAll")} description={tr("settingsDeleteDesc")}>
        <button type="button" className="act act-danger" onClick={() => setDeleting(true)}>
          {tr("settingsDelete")}
        </button>
      </Setting>
      {deleting && (
        <DeleteDialog
          onClose={() => setDeleting(false)}
          onDelete={() => {
            setDeleting(false);
            run(() => {
              clearGameImages();
              return api.deleteAllData();
            }, tr("deleteDone"));
          }}
        />
      )}
    </>
  );
}

function AboutGroup({
  minutes,
  openHow,
  report,
  run,
}: {
  minutes: number;
  openHow: HowId | null;
  report: AsyncState<string>;
  run: RunAction;
}) {
  const { tr } = useLanguage();
  const data = report.status === "ready" ? report.data : null;
  return (
    <>
      <Setting label={`Afterbattle ${APP_VERSION}`} description={tr("settingsVersionDesc")}>
        <button
          type="button"
          className="act"
          disabled={data === null}
          onClick={() => {
            // Spec 36 A1, A2: with what the window itself measured.
            if (data !== null)
              run(
                () => navigator.clipboard.writeText(withInterface(data)),
                tr("diagnosticsCopied"),
              );
          }}
        >
          {tr("diagnosticsCopy")}
        </button>
      </Setting>
      <Setting
        label={tr("settingsReleases")}
        description={<span className="setting-path">{RELEASES_URL}</span>}
      >
        <button
          type="button"
          className="act"
          onClick={() =>
            run(() => navigator.clipboard.writeText(RELEASES_URL), tr("settingsReleasesCopied"))
          }
        >
          {tr("settingsReleasesCopy")}
        </button>
      </Setting>
      <HowItWorks
        minutes={minutes}
        initial={openHow}
        diagnostics={<DiagnosticsLines report={data ?? "{}"} />}
      />
    </>
  );
}

export function SettingsPage({
  snapshot,
  onChanged,
  openHow = null,
}: {
  snapshot: AppSnapshot;
  onChanged: () => void;
  /** Opened from a "?" on a screen: this "Jak to działa" entry is open (spec 33 §4). */
  openHow?: HowId | null;
}) {
  const { language, setLanguage, tr } = useLanguage();
  const [group, setGroup] = useState<Group>(openHow ? "about" : "game");
  const [error, setError] = useState<string | undefined | null>(null);
  const [notice, setNotice] = useState<{ text: string; count: number } | null>(null);
  const [noticeShown, setNoticeShown] = useState(false);
  const [minutes, setMinutes] = useState(snapshot.inactivityMinutes);
  const version = useDataVersion();
  const diagnostics = useAsync(() => api.diagnostics(language), [language], {
    refreshKey: version,
  });
  // A notice ("Zapisano") goes out on its own (spec 31 §2 motion list).
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNoticeShown(false), SAVED_SHOW_MS);
    return () => window.clearTimeout(timer);
  }, [notice]);
  const say = (text: string) => {
    setNotice((last) => ({ text, count: (last?.count ?? 0) + 1 }));
    setNoticeShown(true);
  };
  const run: RunAction = (action, done) => {
    setError(null);
    action().then(
      () => {
        if (done) say(done);
        onChanged();
      },
      (failure: { code?: string }) => setError(failure?.code),
    );
  };
  // Spec 31 §4: the language and the end of a session save at once, without "Zapisz".
  const save = (nextLanguage: Language, nextMinutes: number) =>
    run(() =>
      api.updatePreferences(nextLanguage, nextMinutes).then(() => {
        setMinutes(nextMinutes);
        say("");
      }),
    );
  const groups: { value: Group; label: string }[] = [
    { value: "game", label: tr("settingsGroupGame") },
    { value: "you", label: tr("settingsGroupYou") },
    { value: "data", label: tr("settingsGroupData") },
    { value: "privacy", label: tr("settingsGroupPrivacy") },
    { value: "about", label: tr("settingsAbout") },
  ];
  const bodies: Record<Group, () => ReactNode> = {
    game: () => <GameGroup snapshot={snapshot} run={run} />,
    you: () => (
      <>
        <Setting label={tr("settingsLanguage")} description={tr("settingsLanguageDesc")}>
          <SegmentedControl
            label={tr("settingsLanguage")}
            value={language}
            options={[
              { value: "pl", label: "Polski" },
              { value: "en", label: "English" },
            ]}
            onChange={(next) => {
              setLanguage(next);
              save(next, minutes);
            }}
          />
        </Setting>
        <SessionEnd minutes={minutes} onSave={(next) => save(language, next)} />
      </>
    ),
    data: () => <DataGroup snapshot={snapshot} report={diagnostics.state} run={run} />,
    privacy: () => <PrivacyGroup run={run} />,
    about: () => (
      <AboutGroup minutes={minutes} openHow={openHow} report={diagnostics.state} run={run} />
    ),
  };
  return (
    <Screen>
      <ScreenHead
        title={
          <TitleTabs
            name="settings"
            title={tr("settingsTitle")}
            tabs={groups}
            value={group}
            onChange={(next) => {
              setError(null);
              setGroup(next);
            }}
          />
        }
        facts={[
          notice && (
            <span role="status" className="setting-saved" data-shown={noticeShown}>
              {/* The words of a saved setting follow the language chosen with it. */}
              {notice.text || tr("settingsSaved")}
              {/* Spec 33 §3: Settings stay cool; a save flashes once. */}
              {!prefersReducedMotion() && <EmberFlash key={notice.count} />}
            </span>
          ),
        ]}
      />
      {error !== null && <ErrorNote code={error} />}
      <TabPanel name="settings" value={group}>
        <div className="settings">{bodies[group]()}</div>
      </TabPanel>
    </Screen>
  );
}
