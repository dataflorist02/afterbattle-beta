/**
 * A number that travels (spec 38, 4C): the clicked number goes to its place on the next screen
 * and back, and the plate of a session with it (the View Transitions API). The two names are
 * given for the time of one transition only, to one element at a time. The rest of the page does
 * not cross-fade (base.css). Without the API, with reduced motion or with the number outside the
 * window the new screen simply stands.
 */
import { flushSync } from "react-dom";
import { prefersReducedMotion } from "./motion";

/** The names the two pictures share (CSS `view-transition-name`). */
const NUMBER_NAME = "liczba";
const PLATE_NAME = "plyta";
/** The longest the old screen stands while the next one loads its number. */
export const ARRIVAL_MS = 400;

export interface Travellers {
  number: HTMLElement | null;
  plate?: HTMLElement | null;
}

interface Transition {
  finished: Promise<void>;
  ready: Promise<void>;
  updateCallbackDone: Promise<void>;
  skipTransition(): void;
}
type Start = (update: () => Promise<void>) => Transition;

/** The transition on screen: ended at once by whatever comes next. */
let running: { settle: () => void } | null = null;

/** Does the navigation of a transition underway, if it still waits, and drops its motion. */
export function settleTravel(): void {
  running?.settle();
}

function inWindow(element: HTMLElement | null | undefined): element is HTMLElement {
  if (!element) return false;
  const { width, height, top, bottom, left, right } = element.getBoundingClientRect();
  return (
    width > 0 &&
    height > 0 &&
    bottom > 0 &&
    right > 0 &&
    top < window.innerHeight &&
    left < window.innerWidth
  );
}

/**
 * The travellers of the new screen once its number is there; null when it does not come. A
 * screen that is returned to has loaded long ago: nothing to wait for.
 */
function arrival(to: () => Travellers, wait: boolean): Promise<Travellers | null> {
  const now = to();
  if (now.number || !wait) return Promise.resolve(now.number ? now : null);
  return new Promise((resolve) => {
    const done = (found: Travellers | null) => {
      observer.disconnect();
      clearTimeout(timer);
      resolve(found);
    };
    const observer = new MutationObserver(() => {
      const found = to();
      if (found.number) done(found);
    });
    const timer = setTimeout(() => done(null), ARRIVAL_MS);
    observer.observe(document.body, { childList: true, subtree: true });
  });
}

export function travel({
  from,
  update,
  to,
  back = false,
}: {
  /** The number (and the plate) on the screen that is left. */
  from: Travellers;
  /** The navigation; always done, exactly once. */
  update: () => void;
  /** Finds them on the new screen; asked again while it loads. */
  to: () => Travellers;
  back?: boolean;
}): void {
  settleTravel();
  const start = (document as Document & { startViewTransition?: Start }).startViewTransition;
  if (typeof start !== "function" || prefersReducedMotion() || !inWindow(from.number)) {
    update();
    return;
  }
  const root = document.documentElement;
  const named: HTMLElement[] = [];
  const unname = () => {
    for (const element of named.splice(0)) element.style.viewTransitionName = "";
  };
  const name = (number: HTMLElement, plate: HTMLElement | null | undefined) => {
    number.style.viewTransitionName = NUMBER_NAME;
    named.push(number);
    if (!inWindow(plate)) return;
    plate.style.viewTransitionName = PLATE_NAME;
    named.push(plate);
  };
  let updated = false;
  const navigate = () => {
    if (updated) return;
    updated = true;
    unname();
    flushSync(update);
  };
  let transition: Transition | null = null;
  const end = () => {
    unname();
    if (running !== me) return;
    running = null;
    delete root.dataset.travel;
  };
  const me = {
    settle: () => {
      transition?.skipTransition();
      end();
      navigate();
    },
  };
  running = me;
  root.dataset.travel = back ? "back" : "there";
  const plated = inWindow(from.plate);
  name(from.number, from.plate);
  try {
    transition = start.call(document, async () => {
      navigate();
      // Skipped meanwhile: the next navigation has the names now.
      if (running !== me) return;
      const found = await arrival(to, !back);
      if (running !== me) return;
      if (!found || !inWindow(found.number)) {
        transition?.skipTransition();
        return;
      }
      // The head stands: its number arrives by itself, only the rest comes in.
      found.number.closest(".head")?.setAttribute("data-still", "");
      name(found.number, plated ? found.plate : null);
    });
  } catch {
    end();
    navigate();
    return;
  }
  transition.finished.then(end, end);
  transition.ready.catch(() => {});
  transition.updateCallbackDone.catch(() => {});
}
