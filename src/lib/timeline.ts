/**
 * One moment of a battle (spec 38, 4B): what was already lost at a second, and the time that
 * plays through the battle. Plain counting on the anonymous lines of the backend.
 */
import type { BattleStateOdds, BattleTimeline, TimelineTank } from "../types";

/** Own battles a share of wins needs (`ENOUGH_BATTLES` of battle_timeline.rs). */
export const MIN_STATE_BATTLES = 10;
/** The longest turning point (`TURNING_WINDOW_SECONDS` of battle_timeline.rs). */
export const TURN_SECONDS = 60;
/** The whole battle plays in this long. */
export const PLAY_MS = 6_000;

export interface Moment {
  /** Alive on each side. */
  own: number;
  enemy: number;
  /** Destroyed so far: by the player's team and of it. */
  destroyed: number;
  lost: number;
  /** Destroyed by the player so far; null when it is not known when. */
  kills: number | null;
  ended: boolean;
}

/** A tank is gone from the second it was destroyed in. */
const gone = (tank: TimelineTank, second: number) => !tank.survived && tank.endSeconds <= second;

export function momentAt(timeline: BattleTimeline, second: number): Moment {
  const lost = timeline.own.filter((tank) => gone(tank, second)).length;
  const fallen = timeline.enemy.filter((tank) => gone(tank, second));
  return {
    own: timeline.own.length - lost,
    enemy: timeline.enemy.length - fallen.length,
    destroyed: fallen.length,
    lost,
    kills: timeline.victimsKnown ? fallen.filter((tank) => tank.destroyedByPlayer).length : null,
    ended: second >= timeline.durationSeconds,
  };
}

/** The own battles that came to this moment; null before they are counted. */
export function oddsAt(
  odds: BattleStateOdds | null,
  { own, enemy }: Pick<Moment, "own" | "enemy">,
): BattleStateOdds["states"][number] | null {
  return odds?.states.find((state) => state.ownAlive === own && state.enemyAlive === enemy) ?? null;
}

export type ClockPhase = "start" | "playing" | "paused" | "end";

/**
 * The time on the screen. It lives outside React: the line, the slider and the numbers write
 * themselves when it moves. The loop stands while nothing plays or the window is hidden.
 */
export class BattleClock {
  second: number;
  readonly duration: number;
  private playing = false;
  /** The running loop; null while it stands. */
  private frame: number | null = null;
  private last: number | null = null;
  private readonly listeners = new Set<() => void>();

  constructor(duration: number, second = duration) {
    this.duration = duration;
    this.second = second;
  }

  get phase(): ClockPhase {
    if (this.playing) return "playing";
    if (this.second >= this.duration) return "end";
    return this.second <= 0 ? "start" : "paused";
  }

  /** Goes on from the second it stands on; from the end it starts again. */
  play(): void {
    if (this.playing) return;
    if (this.second >= this.duration) this.second = 0;
    this.playing = true;
    document.addEventListener("visibilitychange", this.onVisibility);
    this.run();
    this.tell();
  }

  pause(): void {
    if (this.playing) this.move(Math.round(this.second), false);
  }

  toggle(): void {
    if (this.playing) this.pause();
    else this.play();
  }

  /** The player took the time over. */
  seek(second: number): void {
    this.move(Math.max(0, Math.min(this.duration, Math.round(second))), false);
  }

  /** The loop lives as long as somebody looks. */
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    if (this.playing) {
      document.addEventListener("visibilitychange", this.onVisibility);
      this.run();
    }
    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size === 0) this.halt();
    };
  }

  private move(second: number, playing: boolean): void {
    if (second === this.second && playing === this.playing) return;
    this.second = second;
    this.playing = playing;
    if (!playing) this.halt();
    this.tell();
  }

  private tell(): void {
    for (const listener of [...this.listeners]) listener();
  }

  private readonly onVisibility = () => {
    if (document.hidden) this.stand();
    else this.run();
  };

  private run(): void {
    if (this.frame !== null || document.hidden) return;
    this.last = null;
    this.frame = requestAnimationFrame(this.tick);
  }

  private stand(): void {
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    this.frame = null;
  }

  private halt(): void {
    this.stand();
    document.removeEventListener("visibilitychange", this.onVisibility);
  }

  private readonly tick = (now: number) => {
    // A late frame moves the time by a tenth of a second at most, so nothing jumps.
    const passed = this.last === null ? 0 : Math.min(100, now - this.last);
    this.last = now;
    this.frame = requestAnimationFrame(this.tick);
    const second = Math.min(this.duration, this.second + (passed / PLAY_MS) * this.duration);
    this.move(second, second < this.duration);
  };
}

/** Battles that played by themselves in this run of the app; each does so once. */
export const playedBattles = new Set<string>();
