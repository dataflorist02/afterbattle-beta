/**
 * The one icon set of the app (spec 35 P12): 20 px, a 1.8 px stroke with round ends and joins,
 * drawn in the text colour. Each icon keeps the grid it was drawn on (20 or 24 units); the stroke
 * does not scale with it (CSS `.icon * { vector-effect: non-scaling-stroke }`), so every icon has
 * the same 1.8 px line. Icons are decorative (aria-hidden); the control that holds one carries the
 * name.
 */
import type { ReactElement } from "react";

interface Drawing {
  grid: 20 | 24;
  shape: ReactElement;
}

const ICONS = {
  // Navigation (moved from the rail, spec 29 §4).
  overview: {
    grid: 24,
    shape: (
      <>
        <rect x="4" y="4" width="7" height="7" rx="1.5" />
        <rect x="13" y="4" width="7" height="7" rx="1.5" />
        <rect x="4" y="13" width="7" height="7" rx="1.5" />
        <rect x="13" y="13" width="7" height="7" rx="1.5" />
      </>
    ),
  },
  session: { grid: 24, shape: <polyline points="3 12 7 12 10 5 14 19 17 12 21 12" /> },
  tanks: {
    grid: 24,
    shape: (
      <>
        <rect x="3" y="14" width="18" height="5" rx="2.5" />
        <rect x="6" y="9" width="9" height="5" rx="1.5" />
        <line x1="15" y1="11.5" x2="21" y2="11.5" />
      </>
    ),
  },
  goals: {
    grid: 24,
    shape: (
      <>
        <circle cx="12" cy="12" r="8" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="12" cy="12" r="0.8" />
      </>
    ),
  },
  history: {
    grid: 24,
    shape: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <polyline points="12 7.5 12 12 15 14" />
      </>
    ),
  },
  maps: {
    grid: 24,
    shape: (
      <>
        <polygon points="3 6 9 4 15 6 21 4 21 18 15 20 9 18 3 20" />
        <line x1="9" y1="4" x2="9" y2="18" />
        <line x1="15" y1="6" x2="15" y2="20" />
      </>
    ),
  },
  settings: {
    grid: 24,
    shape: (
      <>
        <line x1="4" y1="7" x2="20" y2="7" />
        <line x1="4" y1="17" x2="20" y2="17" />
        <circle cx="9" cy="7" r="2.2" />
        <circle cx="15" cy="17" r="2.2" />
      </>
    ),
  },
  // Signs.
  check: { grid: 24, shape: <polyline points="5 12 10 17 19 7" /> },
  "chevron-left": { grid: 20, shape: <path d="M12 5l-5 5 5 5" /> },
  "chevron-right": { grid: 20, shape: <path d="M8 5l5 5-5 5" /> },
  "chevron-down": { grid: 20, shape: <path d="M5 8l5 5 5-5" /> },
  help: {
    grid: 20,
    shape: (
      <>
        <circle cx={10} cy={10} r={8} />
        <path d="M7.8 7.6a2.3 2.3 0 0 1 4.4.9c0 1.5-2.2 1.9-2.2 3.2" />
        <path d="M10 14.6v.01" />
      </>
    ),
  },
  info: {
    grid: 20,
    shape: (
      <>
        <circle cx={10} cy={10} r={8} />
        <path d="M10 9v5" />
        <path d="M10 6.2v.01" />
      </>
    ),
  },
} satisfies Record<string, Drawing>;

export type IconName = keyof typeof ICONS;
export const ICON_NAMES = Object.keys(ICONS) as IconName[];

export const ICON_SIZE = 20;
export const ICON_STROKE = 1.8;

export function Icon({ name, size = ICON_SIZE }: { name: IconName; size?: number }) {
  const { grid, shape } = ICONS[name];
  return (
    <svg
      className={`icon icon-${name}`}
      width={size}
      height={size}
      viewBox={`0 0 ${grid} ${grid}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={ICON_STROKE}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {shape}
    </svg>
  );
}
