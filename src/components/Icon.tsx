import { isHe } from '../lib/i18n';
import { litPath } from '../lib/moon';

/**
 * The app's icons: a 24 grid, one stroke of 2 with square ends and sharp corners, discs and straight lines only,
 * like the letters of Miriam Libre. Each entry: the lines, and (for the tabs) what fills when it is the open one.
 */
const PATHS: Record<string, string> = {
  next: 'M15 19l-7-7 7-7', // points left (Hebrew "next")
  prev: 'M9 19l7-7-7-7', // points right (Hebrew "previous")
  back: 'M20 12H5M13 5l7 7-7 7', // Hebrew "back" points right
  down: 'M5 9l7 7 7-7',
  close: 'M19 5L5 19M5 5l14 14',
  plus: 'M12 4v16M4 12h16',
  pin: 'M12 21.5L6 13.6a7.5 7.5 0 1 1 12 0zM12 11.5a2.4 2.4 0 1 0 0-4.8 2.4 2.4 0 0 0 0 4.8z',
  locate: 'M12 1.5V6M12 18v4.5M1.5 12H6M18 12h4.5M12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12z',
  candle: 'M8.5 11h7v10h-7zM4 21h16M12 8.4c2-1.6 2-3.8 0-6.4-2 2.6-2 4.8 0 6.4z',
  book: 'M12 6.5C9.5 4.5 6.5 4 3 4v14.5c3.5 0 6.5.5 9 2.5 2.5-2 5.5-2.5 9-2.5V4c-3.5 0-6.5.5-9 2.5zM12 6.5V21',
  today: 'M3 5h18v16H3zM3 10h18M8 2v5M16 2v5',
  edit: 'M4 20l1-5L16 4l4 4L9 19zM13 7l4 4',
  bell: 'M5 18V11a7 7 0 1 1 14 0v7M2.5 18h19M9.5 21.5h5',
  search: 'M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15zM16 16l5.5 5.5',
  share: 'M4 12v9h16v-9M12 16V3M6.5 8L12 2.5 17.5 8',
  download: 'M4 14v7h16v-7M12 2v13M6.5 10l5.5 5.5 5.5-5.5',
  upload: 'M4 14v7h16v-7M12 16V3M6.5 8L12 2.5 17.5 8',
  check: 'M4 12.5l5.5 5.5L20 7',
  info: 'M12 21.5a9.5 9.5 0 1 0 0-19 9.5 9.5 0 0 0 0 19zM12 11v6M12 7v2',
  // the tabs
  tabMonth: 'M5 4.2a0.8 0.8 0 1 0 0 1.6 0.8 0.8 0 0 0 0-1.6zM12 4.2a0.8 0.8 0 1 0 0 1.6 0.8 0.8 0 0 0 0-1.6zM19 4.2a0.8 0.8 0 1 0 0 1.6 0.8 0.8 0 0 0 0-1.6zM5 11.2a0.8 0.8 0 1 0 0 1.6 0.8 0.8 0 0 0 0-1.6zM12 11.2a0.8 0.8 0 1 0 0 1.6 0.8 0.8 0 0 0 0-1.6zM19 11.2a0.8 0.8 0 1 0 0 1.6 0.8 0.8 0 0 0 0-1.6zM12 18.2a0.8 0.8 0 1 0 0 1.6 0.8 0.8 0 0 0 0-1.6zM19 18.2a0.8 0.8 0 1 0 0 1.6 0.8 0.8 0 0 0 0-1.6z',
  tabMonthOn: 'M5 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM12 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM19 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM5 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM19 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM12 17a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM19 17a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  tabZmanim: 'M1.5 18h21M4 18a8 8 0 0 1 16 0M12 7V3M4.5 10L2 7.5M19.5 10L22 7.5',
  tabMine: 'M12 11.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM3 21.5a9 7.5 0 0 1 18 0z',
  tabSettings: 'M2 7h6M14 7h8M2 17h8M16 17h6M11 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM13 20a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
};

export type IconName = keyof typeof PATHS;

// left-to-right (English): the direction arrows point the other way
const LTR: Record<string, string> = { next: PATHS.prev, prev: PATHS.next, back: 'M4 12h15M11 5l-7 7 7 7' };

export function Icon({ name, size = 20, solid }: { name: IconName | string; size?: number; solid?: boolean }) {
  const d = (!isHe() && LTR[name]) || (solid && PATHS[name + 'On']) || PATHS[name];
  return (
    <svg className="ic" width={size} height={size} viewBox="0 0 24 24" fill={solid || name === 'tabMonth' ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2} strokeMiterlimit={10} aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

/** Today's tab: the moon as it is tonight */
export function MoonIcon({ angle, flipped, size = 26 }: { angle: number; flipped?: boolean; size?: number }) {
  return (
    <svg className="ic" width={size} height={size} viewBox="-12 -12 24 24" aria-hidden="true">
      <circle r="9.5" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d={litPath(angle)} fill="currentColor" transform={`scale(${flipped ? -9.5 : 9.5} 9.5)`} />
    </svg>
  );
}

/** The app mark (the same drawing as the app icon, scripts/icon/build.mjs) */
export function BrandMark({ size = 32 }: { size?: number }) {
  return <img className="brand-mark" src="icon.svg" width={size} height={size} alt="" />;
}
