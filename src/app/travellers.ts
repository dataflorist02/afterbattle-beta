/**
 * Where the numbers and plates that travel stand (spec 38, 4C). A list marks its numbers with the
 * battle or session they belong to (`data-number`) and its plates with the session (`data-plate`).
 * The screen kept behind a battle is not displayed, so nothing is found there.
 */
const displayed = (element: HTMLElement) =>
  element.closest<HTMLElement>("[data-screen]")?.style.display !== "none";

function marked(name: "number" | "plate", id: string): HTMLElement | null {
  for (const element of document.querySelectorAll<HTMLElement>(`[data-${name}]`))
    if (element.dataset[name] === id && displayed(element)) return element;
  return null;
}

/** Whether the list has a place for this number, on screen or kept behind a battle. */
export const hasNumber = (id: string) =>
  [...document.querySelectorAll<HTMLElement>("[data-number]")].some(
    (element) => element.dataset.number === id,
  );
/** The number of a battle or a session in the list on screen. */
export const sharedNumber = (id: string) => marked("number", id);
/** The plate of a session in the list on screen. */
export const sharedPlate = (id: string) => marked("plate", id);

/** The huge number of the battle, or of the screen without one. */
export const screenHero = (screen: "battle" | "list") =>
  document.querySelector<HTMLElement>(`[data-screen="${screen}"] .hero > .big`);
/** The large plate of Session; not its place while it is unknown whether it was forged. */
export const screenPlate = () =>
  document.querySelector<HTMLElement>(
    '[data-screen="list"] .session-plate > .damast-plate[role="img"]',
  );

/** A screen that is returned to stands: what came in once does not come in again. */
export function finishEntrances(): void {
  const screen = document.querySelector<HTMLElement>('[data-screen="list"]');
  for (const animation of screen?.getAnimations?.({ subtree: true }) ?? [])
    if (animation.effect?.getComputedTiming().endTime !== Infinity) animation.finish();
}
