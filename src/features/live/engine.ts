/**
 * The live background (spec 38, 2B): one material in two temperatures, drawn all the time by one
 * shader. This is its engine: the size of the buffer, where the text ends, the loop with its
 * clock, and the WebGL2 picture. What it costs depends on the app's own window only (visible,
 * focused, scrolled), never on the game.
 */
import fragmentSource from "./shader.frag?raw";
import { createProgram } from "../damast/gl";

/** The background's CSS height; its width is the content's, right of the navigation. */
export const LIVE_HEIGHT = 600;
/** The buffer's share of the CSS size (no devicePixelRatio): the first thing to lower (1/3). */
export const LIVE_BUFFER = 1 / 2;
/** 30 frames a second with the focus; 15 without it: the second thing to lower (10). */
export const LIVE_FRAME_MS = 1000 / 30;
export const LIVE_FRAME_MS_BACKGROUND = 1000 / 15;
/** The shader's clock starts here: a moment the author chose. */
export const LIVE_START_SECONDS = 590;
const FADE = 0.66;
/** Shares of a second: a new temperature stands after about 2 s, a push has gone in as long. */
const WARMING = 1.6;
const CALMING = 1.1;
/** A new battle makes the material flow up to six times faster. */
const PUSH_SPEED = 5;
/** A frame that came late moves the clock by this much at most. */
const LONGEST_STEP = 0.1;
/** The title's facts reach over the picture's calm part: they count less by this share. */
const META_SHARE = 0.12;
const TEXT_MIN = 0.3;
const TEXT_MAX = 0.8;

export function bufferSize(cssWidth: number): { width: number; height: number } {
  return {
    width: Math.max(1, Math.round(cssWidth * LIVE_BUFFER)),
    height: Math.round(LIVE_HEIGHT * LIVE_BUFFER),
  };
}

/** One row of text over the background: its right edge from the background's left edge. */
export interface TextRow {
  right: number;
  /** The facts by the title, not a row of numbers. */
  meta: boolean;
}

/** `uText`: the right edge of the widest row as a share of the width, 0.3–0.8. */
export function textEdge(rows: readonly TextRow[], width: number): number {
  if (!(width > 0)) return TEXT_MIN;
  let edge = 0;
  for (const row of rows)
    edge = Math.max(edge, (row.right - (row.meta ? width * META_SHARE : 0)) / width);
  return Math.max(TEXT_MIN, Math.min(TEXT_MAX, edge));
}

export interface LiveMoment {
  /** −1 (frozen) … 1 (glowing). */
  temperature: number;
  /** Seconds on the shader's clock. */
  time: number;
}

export interface LivePicture {
  draw(moment: LiveMoment): void;
  resize(cssWidth: number, text: number): void;
  dispose(): void;
}

export interface LiveConditions {
  /** The document is visible (the window is not minimised or covered). */
  visible: boolean;
  /** The background is not scrolled out of the window. */
  inView: boolean;
  /** The window has the focus. */
  focused: boolean;
  /** The screen has no background (Settings). */
  off: boolean;
  reduced: boolean;
}

/** Draws the picture while it can be seen, and only then. */
export class LiveLoop {
  /** Seconds on the shader's clock. */
  time = LIVE_START_SECONDS;
  private temperature = 0;
  private goal = 0;
  private rush = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private last = 0;
  private due = 0;
  private disposed = false;
  private readonly picture: LivePicture;
  private conditions: LiveConditions;

  constructor(picture: LivePicture, conditions: LiveConditions) {
    this.picture = picture;
    this.conditions = conditions;
    this.settle();
  }

  set(change: Partial<LiveConditions>): void {
    this.conditions = { ...this.conditions, ...change };
    this.settle();
  }

  /** A new temperature: in about 2 s, or `atOnce` (the first one, reduced motion). */
  warmTo(goal: number, atOnce = false): void {
    if (this.goal === goal && !atOnce) return;
    this.goal = goal;
    if (!atOnce && !this.conditions.reduced) return;
    this.temperature = goal;
    if (this.shown()) this.draw();
  }

  /** A new battle: the flow speeds up and calms down. */
  push(): void {
    this.rush = 1;
  }

  resize(cssWidth: number, text: number): void {
    if (this.disposed) return;
    this.picture.resize(cssWidth, text);
    if (this.shown()) this.draw();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    clearTimeout(this.timer);
    this.timer = undefined;
    this.picture.dispose();
  }

  private shown(): boolean {
    const { visible, inView, off } = this.conditions;
    return !this.disposed && visible && inView && !off;
  }

  private interval(): number {
    return this.conditions.focused ? LIVE_FRAME_MS : LIVE_FRAME_MS_BACKGROUND;
  }

  /** Starts, stops or keeps the loop as the conditions say. */
  private settle(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
    if (!this.shown()) return;
    if (this.conditions.reduced) {
      this.temperature = this.goal;
      this.draw();
      return;
    }
    this.last = performance.now();
    this.due = this.last + this.interval();
    this.timer = setTimeout(this.frame, this.interval());
  }

  private readonly frame = (): void => {
    const now = performance.now();
    const step = Math.min(LONGEST_STEP, Math.max(0, now - this.last) / 1000);
    this.last = now;
    this.rush *= Math.exp(-step * CALMING);
    this.time += step * (1 + PUSH_SPEED * this.rush);
    this.temperature += (this.goal - this.temperature) * (1 - Math.exp(-step * WARMING));
    this.draw();
    // From the time the frame was due, so the frames keep their number a second.
    this.due = Math.max(this.due + this.interval(), now);
    this.timer = setTimeout(this.frame, this.due - now);
  };

  private draw(): void {
    this.picture.draw({ temperature: this.temperature, time: this.time });
  }
}

/** The shader on a WebGL2 context; throws when the GPU refuses it. */
export function createLivePicture(gl: WebGL2RenderingContext): LivePicture {
  const { program, dispose } = createProgram(gl, fragmentSource, "live background");
  gl.useProgram(program);
  const at = (name: string) => gl.getUniformLocation(program, name);
  const [size, time, temperature, text] = [at("uSize"), at("uTime"), at("uTemp"), at("uText")];
  gl.uniform1f(at("uFade"), FADE);
  const vertexArray = gl.createVertexArray();
  gl.bindVertexArray(vertexArray);
  return {
    draw(moment) {
      gl.uniform1f(temperature, moment.temperature);
      gl.uniform1f(time, moment.time);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    resize(cssWidth, edge) {
      const { width, height } = bufferSize(cssWidth);
      if (gl.canvas.width !== width || gl.canvas.height !== height) {
        gl.canvas.width = width;
        gl.canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
      gl.uniform2f(size, width, height);
      gl.uniform1f(text, edge);
    },
    dispose() {
      // The canvas lives as long as the window: its context stays, for React's repeated effects.
      gl.deleteVertexArray(vertexArray);
      dispose();
    },
  };
}
