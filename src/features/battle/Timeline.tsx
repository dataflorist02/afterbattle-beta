/**
 * The timeline of a battle (spec 38, stage 4): 15 lines of the own team over the axis, 15 of the
 * other under it, each as long as its tank lived. No names, no list: only the player's tank is
 * named, and the class and tier of the tanks it destroyed or was destroyed by (D17). The player's
 * line is the screen's one hot spot.
 *
 * The same drawing lies twice: the future faint, the past at full strength in a window that the
 * time slides over it. The window and what is in it move against each other by `transform` only.
 */
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { useLanguage } from "../../i18n/language";
import { NBSP, formatDuration, formatTier } from "../../lib/format";
import { countLabel } from "../../lib/plural";
import { momentAt, type BattleClock } from "../../lib/timeline";
import { CLASS_KEYS } from "../../lib/vehicleClass";
import type { BattleTimeline, TimelineTank } from "../../types";
import { score } from "./Moment";

/** Room for the words after the last second, and for the glow before the first (layout.css). */
const AFTER_PX = 108;
const BEFORE_PX = 16;
/** A minute closer to the end than this has no label. */
const LAST_LABEL_SECONDS = 20;

type Side = "own" | "enemy";
interface Line {
  tank: TimelineTank;
  side: Side;
  /** From 0 at the top of its side. */
  row: number;
}

const place = (values: Record<string, string | number>) => values as CSSProperties;

function kindOf(tank: TimelineTank): "player" | "killer" | undefined {
  if (tank.isPlayer) return "player";
  return tank.destroyedPlayer ? "killer" : undefined;
}

/** Everything that is drawn; it lies on the screen twice, so it has no state and no controls. */
function Drawing({
  timeline,
  lines,
  tank,
  lossPoints,
}: {
  timeline: BattleTimeline;
  lines: readonly Line[];
  tank: string;
  lossPoints: number | null;
}) {
  const { language, tr } = useLanguage();
  const at = (second: number) => `${(second / timeline.durationSeconds) * 100}%`;
  const { turningPoint: turn } = timeline;
  const player = lines.find((line) => line.tank.isPlayer);
  const survivors = timeline.own.filter((item) => item.survived).length;
  const minutes: number[] = [];
  for (let at = 0; at < timeline.durationSeconds - LAST_LABEL_SECONDS || at === 0; at += 60)
    minutes.push(at);
  return (
    <div className="timeline-drawing">
      {turn && (
        <>
          <span
            data-place
            className="timeline-turn"
            style={{ left: at(turn.fromSeconds), width: at(turn.toSeconds - turn.fromSeconds) }}
          />
          <span data-place className="timeline-text timeline-turn-text">
            <span style={place({ "--part": turn.fromSeconds / timeline.durationSeconds })} />
            <span>{tr("timelineTurn", { time: formatDuration(turn.fromSeconds) })}</span>
          </span>
        </>
      )}
      {lines.map((line, index) => (
        <span
          key={index}
          data-place
          className="timeline-line"
          data-side={line.side}
          data-kind={kindOf(line.tank)}
          data-weight={line.tank.weight}
          style={place({ width: at(line.tank.endSeconds), "--row": line.row })}
        />
      ))}
      {player &&
        lines
          .filter(({ tank: other }) => other.destroyedByPlayer || other.destroyedPlayer)
          .map((line, index) => (
            <span
              key={index}
              data-place
              className="timeline-link"
              data-kind={line.tank.destroyedPlayer ? "killer" : "victim"}
              style={place({
                left: at((line.tank.destroyedPlayer ? player : line).tank.endSeconds),
                "--row": player.row,
                "--rows": timeline.own.length - player.row + line.row,
              })}
            />
          ))}
      {minutes.map((second) => (
        <span
          key={second}
          data-place
          className="timeline-text timeline-minute"
          data-first={second === 0 || undefined}
          style={{ left: at(second) }}
        >
          {formatDuration(second)}
        </span>
      ))}
      {survivors > 0 && (
        <span
          data-place
          className="timeline-text timeline-left"
          style={place({ "--row": timeline.own.length - (survivors + 1) / 2 })}
        >
          {survivors} {countLabel(survivors, "survivors", language)}
        </span>
      )}
      {player && !player.tank.survived && (
        <span
          data-place
          className="timeline-text timeline-you"
          style={place({ "--row": player.row })}
        >
          <span style={place({ "--part": player.tank.endSeconds / timeline.durationSeconds })} />
          <span>
            {tank} {formatDuration(player.tank.endSeconds)}
            {lossPoints !== null &&
              `, −${lossPoints}${NBSP}${countLabel(lossPoints, "points", language)}`}
          </span>
        </span>
      )}
    </div>
  );
}

export function Timeline({
  timeline,
  tank,
  lossPoints,
  clock,
}: {
  timeline: BattleTimeline;
  /** The player's tank, the only one with a name. */
  tank: string;
  lossPoints: number | null;
  clock: BattleClock;
}) {
  const { tr } = useLanguage();
  const chart = useRef<HTMLDivElement>(null);
  const past = useRef<HTMLDivElement>(null);
  const cursor = useRef<HTMLSpanElement>(null);
  const slider = useRef<HTMLInputElement>(null);
  const dragging = useRef(false);
  const lines = useMemo<Line[]>(
    () => [
      ...timeline.own.map((item, row) => ({ tank: item, side: "own" as const, row })),
      ...timeline.enemy.map((item, row) => ({ tank: item, side: "enemy" as const, row })),
    ],
    [timeline],
  );
  const [read, setRead] = useState<number | null>(null);
  const [stop, setStop] = useState(() =>
    Math.max(
      0,
      lines.findIndex((line) => line.tank.isPlayer),
    ),
  );

  useLayoutEffect(() => {
    const write = () => {
      const second = Math.floor(clock.second);
      const part = second / clock.duration;
      const window = past.current;
      const ended = part >= 1;
      const shift = `(100% - ${AFTER_PX + BEFORE_PX}px) * ${1 - part} + ${AFTER_PX}px`;
      if (window) {
        window.style.transform = `translateX(${ended ? "0px" : `calc(-1 * (${shift}))`})`;
        const drawing = window.firstElementChild as HTMLElement;
        drawing.style.transform = `translateX(${ended ? "0px" : `calc(${shift})`})`;
      }
      if (cursor.current) {
        cursor.current.style.transform = `translateX(calc(100% * ${part}))`;
        cursor.current.toggleAttribute("data-end", ended);
      }
      if (slider.current) {
        const { own, enemy } = momentAt(timeline, second);
        slider.current.value = String(second);
        slider.current.setAttribute(
          "aria-valuetext",
          tr("momentSliderText", { time: formatDuration(second), own, enemy }),
        );
      }
    };
    write();
    return clock.subscribe(write);
  }, [clock, timeline, tr]);

  const words = ({ tank: item, side }: Line): string => {
    const key = item.vehicleClass && CLASS_KEYS[item.vehicleClass];
    const known = key && [tr(key[1]), formatTier(item.tier)].filter(Boolean).join(" ");
    return [
      ...(item.isPlayer
        ? [tank, tr("timelineYourTank")]
        : [side === "own" ? tr("yourTeam") : (known ?? tr("timelineEnemy"))]),
      ...(item.destroyedPlayer ? [tr("timelineKiller")] : []),
      ...(item.destroyedByPlayer ? [tr("timelineVictim")] : []),
      item.survived ? tr("timelineSurvived") : formatDuration(item.endSeconds),
    ].join(", ");
  };
  const { turningPoint: turn, loss } = timeline;
  const end = momentAt(timeline, timeline.durationSeconds);
  const player = lines.find((line) => line.tank.isPlayer);
  const description = [
    tr("timelineTitle"),
    tr("timelineScoreLabel", { score: score(end.destroyed, end.lost) }),
    turn &&
      tr("timelineTurnLabel", {
        from: formatDuration(turn.fromSeconds),
        to: formatDuration(turn.toSeconds),
      }),
    loss &&
      player &&
      tr("timelineLostLabel", {
        time: formatDuration(player.tank.endSeconds),
        own: loss.ownAlive,
        enemy: loss.enemyAlive,
      }),
    loss &&
      loss.revengeSeconds !== null &&
      tr("timelineRevengeLabel", { time: formatDuration(loss.revengeSeconds) }),
  ]
    .filter(Boolean)
    .join(". ");

  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const last = lines.length - 1;
    const target = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: last }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    chart.current
      ?.querySelectorAll("button")
      .item(Math.max(0, Math.min(last, target)))
      .focus();
  };
  const seek = (event: PointerEvent<HTMLDivElement>) => {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    clock.seek(((event.clientX - left) / (width - AFTER_PX)) * clock.duration);
  };
  const drawing = <Drawing timeline={timeline} lines={lines} tank={tank} lossPoints={lossPoints} />;
  return (
    <section className="timeline">
      <div
        ref={chart}
        className="timeline-chart"
        role="group"
        aria-label={description}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          dragging.current = true;
          event.currentTarget.setPointerCapture?.(event.pointerId);
          seek(event);
        }}
        onPointerMove={(event) => {
          if (dragging.current) seek(event);
        }}
        onPointerUp={() => (dragging.current = false)}
        onPointerCancel={() => (dragging.current = false)}
        onPointerLeave={() => setRead(null)}
      >
        <div className="timeline-layer timeline-future" aria-hidden="true">
          {drawing}
        </div>
        <div ref={past} className="timeline-layer timeline-past" aria-hidden="true">
          <div>{drawing}</div>
        </div>
        <div className="timeline-window" aria-hidden="true">
          <span ref={cursor} className="timeline-cursor" />
        </div>
        {lines.map((line, index) => (
          <button
            key={index}
            type="button"
            className="timeline-stop"
            data-side={line.side}
            style={place({ "--row": line.row })}
            aria-label={words(line)}
            tabIndex={index === stop ? 0 : -1}
            onPointerEnter={() => setRead(index)}
            // A press on the chart takes the time over and leaves the focus where it was.
            onMouseDown={(event) => event.preventDefault()}
            onFocus={() => {
              setStop(index);
              setRead(index);
            }}
            onBlur={() => setRead(null)}
            onKeyDown={(event) => onKeyDown(event, index)}
            onClick={(event) => {
              if (event.detail === 0) clock.seek(line.tank.endSeconds);
            }}
          />
        ))}
      </div>
      <input
        ref={slider}
        type="range"
        className="timeline-slider"
        min={0}
        max={clock.duration}
        step={1}
        defaultValue={clock.duration}
        aria-label={tr("momentSlider")}
        onInput={(event) => clock.seek(Number(event.currentTarget.value))}
      />
      <p className="timeline-legend label-13">
        <span data-side="own">{tr("yourTeam")}</span>
        <span data-side="enemy">{tr("timelineEnemies")}</span>
        <span data-side="weight">{tr("timelineWeight")}</span>
        <span className="timeline-reading">{read !== null && words(lines[read])}</span>
      </p>
    </section>
  );
}

/** The space bar stops and starts the time, unless a control or a field has the focus. */
export function useSpace(clock: BattleClock | null): void {
  useEffect(() => {
    if (!clock) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== " " || event.defaultPrevented) return;
      if (event.target instanceof Element && event.target.closest("button, input, select, a"))
        return;
      event.preventDefault();
      clock.toggle();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [clock]);
}
