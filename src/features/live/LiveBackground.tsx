/**
 * The one canvas under every screen (spec 38, 2B): part of the shell, right of the navigation,
 * 600 px tall, scrolled with the content. It stays while the screens change and only its
 * temperature moves. Without hardware WebGL2, or after a lost context, one of seven still
 * pictures stands in its place.
 */
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import type { CSSProperties } from "react";
import clean from "../../assets/live/clean.jpg";
import cool from "../../assets/live/cool.jpg";
import frosted from "../../assets/live/frosted.jpg";
import frozen from "../../assets/live/frozen.jpg";
import glowing from "../../assets/live/glowing.jpg";
import hot from "../../assets/live/hot.jpg";
import warm from "../../assets/live/warm.jpg";
import { liveTemperature, steelState, type SteelState } from "../../lib/ember";
import { prefersReducedMotion } from "../../lib/motion";
import { openGl } from "../damast/gl";
import { noteLive } from "./diagnostics";
import { LiveLoop, createLivePicture, textEdge, type TextRow } from "./engine";
import { useLive } from "./store";

const FRAMES: Record<SteelState, string> = { glowing, hot, warm, clean, cool, frosted, frozen };

/** Rows of numbers (`text`) and the title's facts (`meta`) mark themselves for the shader. */
function textRows(left: number): TextRow[] {
  return [...document.querySelectorAll<HTMLElement>("[data-live-text]")].map((element) => ({
    right: element.getBoundingClientRect().right - left,
    meta: element.dataset.liveText === "meta",
  }));
}

export function LiveBackground({ off }: { off: boolean }) {
  const live = useLive();
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const loop = useRef<LiveLoop | null>(null);
  const [still, setStill] = useState(false);
  const offNow = useRef(off);
  offNow.current = off;

  // Before the first paint: the measured rows of the first screen are already there.
  useLayoutEffect(() => {
    const element = canvas.current;
    const box = host.current;
    if (still || !element || !box) return;
    const gl = openGl(element);
    let running: LiveLoop;
    const motion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    try {
      if (!gl) throw new Error("no hardware WebGL2");
      const picture = createLivePicture(gl);
      picture.resize(box.clientWidth, textEdge([], 0));
      running = new LiveLoop(picture, {
        visible: document.visibilityState !== "hidden",
        inView: true,
        focused: document.hasFocus(),
        off: offNow.current,
        reduced: prefersReducedMotion(),
      });
    } catch {
      noteLive({ path: "still", reason: "no_webgl2" });
      setStill(true);
      return;
    }
    loop.current = running;
    const note = () =>
      noteLive({ path: "webgl2", reason: prefersReducedMotion() ? "reduced_motion" : null });
    note();

    let first = true;
    const target = () => {
      if (!live.target) return;
      running.warmTo(liveTemperature(live.target.heat, live.target.share), first);
      first = false;
    };
    let shape = "";
    const measure = () => {
      const { left, width } = box.getBoundingClientRect();
      const edge = textEdge(textRows(left), width);
      const next = `${Math.round(width)}|${edge.toFixed(3)}`;
      if (next === shape) return;
      shape = next;
      running.resize(width, edge);
    };
    target();
    measure();
    const unsubscribe = live.subscribe({ target, measure, push: () => running.push() });

    const onVisibility = () => running.set({ visible: document.visibilityState !== "hidden" });
    const onFocus = () => running.set({ focused: true });
    const onBlur = () => running.set({ focused: false });
    const onMotion = () => {
      running.set({ reduced: prefersReducedMotion() });
      note();
    };
    const onLost = (event: Event) => {
      event.preventDefault();
      noteLive({ path: "still", reason: "context_lost" });
      setStill(true);
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", onFocus);
    window.addEventListener("blur", onBlur);
    motion?.addEventListener?.("change", onMotion);
    element.addEventListener("webglcontextlost", onLost);
    const seen =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver((entries) =>
            running.set({ inView: entries[entries.length - 1].isIntersecting }),
          );
    seen?.observe(box);
    const sized = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    sized?.observe(box);
    // The first numbers are measured again in their own font.
    void document.fonts?.ready.then(() => {
      if (loop.current === running) measure();
    });
    return () => {
      loop.current = null;
      unsubscribe();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("blur", onBlur);
      motion?.removeEventListener?.("change", onMotion);
      element.removeEventListener("webglcontextlost", onLost);
      seen?.disconnect();
      sized?.disconnect();
      running.dispose();
    };
  }, [live, still]);

  useEffect(() => loop.current?.set({ off }), [off]);

  return (
    <div ref={host} className="live" aria-hidden="true" data-off={off ? "true" : undefined}>
      {still ? <StillBackground /> : <canvas ref={canvas} aria-hidden="true" />}
    </div>
  );
}

/** The pictures instead of the shader: the state of the screen's temperature, cross-faded. */
function StillBackground() {
  const live = useLive();
  const target = useSyncExternalStore(
    (changed) => live.subscribe({ target: changed, measure() {}, push() {} }),
    () => live.target,
  );
  const state = steelState(target && target.share !== "none" ? target.heat : null);
  const scrim = useRef<HTMLSpanElement>(null);
  const [edge, setEdge] = useState(() => textEdge([], 0));
  useLayoutEffect(() => {
    const measure = () => {
      const box = scrim.current?.parentElement?.getBoundingClientRect();
      if (box) setEdge(textEdge(textRows(box.left), box.width));
    };
    measure();
    window.addEventListener("resize", measure);
    const unsubscribe = live.subscribe({ target() {}, push() {}, measure });
    return () => {
      window.removeEventListener("resize", measure);
      unsubscribe();
    };
  }, [live]);
  return (
    <>
      {(Object.keys(FRAMES) as SteelState[]).map((name) => (
        <img
          key={name}
          src={FRAMES[name]}
          alt=""
          data-state={name}
          data-on={name === state ? "true" : undefined}
        />
      ))}
      <span
        ref={scrim}
        className="live-scrim"
        style={{ "--live-edge": `${(edge * 100).toFixed(1)}%` } as CSSProperties}
      />
    </>
  );
}
