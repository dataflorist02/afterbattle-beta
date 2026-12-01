/**
 * Spec 35 D20: a plate of History turns into the plate of Session when its session opens (the
 * View Transitions API). The clicked plate carries the shared name into the old picture, the
 * Session plate carries it from the style sheet; the update waits for that plate a moment, never
 * longer. Without the API or with reduced motion the session opens as before.
 */
import { flushSync } from "react-dom";
import { prefersReducedMotion } from "./motion";

/** The name both plates share (CSS view-transition-name). */
export const SHARED_PLATE = "damast-plate";
/** The longest the screen waits for the Session plate before the transition goes on. */
export const PLATE_WAIT_MS = 400;
/** The plate of the Session screen. */
const SESSION_PLATE = ".damast-card .damast-plate";

type StartViewTransition = (update: () => Promise<void> | void) => unknown;

/** Resolves when the Session plate is in the page, or after `PLATE_WAIT_MS`. */
function sessionPlate(): Promise<void> {
  return new Promise((resolve) => {
    if (document.querySelector(SESSION_PLATE)) {
      resolve();
      return;
    }
    const observer = new MutationObserver(() => {
      if (!document.querySelector(SESSION_PLATE)) return;
      finish();
    });
    const timer = setTimeout(() => finish(), PLATE_WAIT_MS);
    function finish() {
      observer.disconnect();
      clearTimeout(timer);
      resolve();
    }
    observer.observe(document.body, { childList: true, subtree: true });
  });
}

/**
 * Opens a session from its History plate (`source`) with the shared transition when it can.
 * Returns whether the transition ran.
 */
export function openPlateWithTransition(source: HTMLElement | null, open: () => void): boolean {
  const start = (document as Document & { startViewTransition?: StartViewTransition })
    .startViewTransition;
  if (!source || typeof start !== "function" || prefersReducedMotion()) {
    open();
    return false;
  }
  source.style.viewTransitionName = SHARED_PLATE;
  start.call(document, async () => {
    source.style.viewTransitionName = "";
    flushSync(open);
    await sessionPlate();
  });
  return true;
}
