import Svg, { Path } from 'react-native-svg';

import type { PoiCategory } from '@/types/map';

/** Outline paths on a 24-unit grid, drawn with round 2-unit strokes like the tab icons. */
const PATHS = {
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z M16.5 16.5L21 21',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 11v5.5 M12 7.75v.01',
  close: 'M6 6l12 12M18 6L6 18',
  back: 'M15 5l-7 7 7 7',
  chevronDown: 'M6 9l6 6 6-6',
  chevronRight: 'M9 6l6 6-6 6',
  // Pick one from a list that opens as a sheet, not a dropdown (iOS's selector chevrons).
  chevronUpDown: 'M8 9l4-4 4 4 M8 15l4 4 4-4',
  chevronLeft: 'M15 6l-6 6 6 6',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  // Center the map on me: Apple Maps' arrow.
  locate: 'M20.5 3.5L3.5 10.6l7.4 2.5 2.5 7.4z',
  legend: 'M4.5 6.5v.01 M4.5 12v.01 M4.5 17.5v.01 M9 6.5h11 M9 12h11 M9 17.5h11',
  flag: 'M5 21V4 M5 4.5c5-3 8 2.5 14 0v9c-6 2.5-9-3-14 0',
  // Settings rows.
  car: 'M4 17v-4.5l2-5.5a2 2 0 0 1 1.9-1.3h8.2A2 2 0 0 1 18 7l2 5.5V17z M4 12.5h16 M6 17v2 M18 17v2 M7.5 14.9v.01 M16.5 14.9v.01',
  home: 'M4 11l8-7 8 7 M6 9.5V20h12V9.5 M10 20v-5.5h4V20',
  calendar: 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z M3 10h18 M8 3v4 M16 3v4',
  import: 'M12 3v11 M7.5 9.5L12 14l4.5-4.5 M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3',
  theme: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 3v18 M12 7.5l6 -1.2 M12 12h9 M12 16.5l6 1.2',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 7v5l3.5 2',
  ruler: 'M3.5 15.5l12-12 5 5-12 12z M8 11l2 2 M11 8l2.5 2.5 M14 5l2 2',
  key: 'M8 19a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M11 12l8.5-8.5 M16 7l2.5 2.5',
  help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M9.3 9.5a2.8 2.8 0 1 1 4 2.6c-.8.4-1.3 1-1.3 1.9 M12 17v.01',
  code: 'M8 7l-5 5 5 5 M16 7l5 5-5 5',
  // How to get there, and what a step does.
  walk: 'M13 5.2a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2z M12.5 8.5l-2 6 3.5 3 1.5 5 M10.5 14.5L9 18l-3 4 M7 13l1.5-3.5 4-1.3 2 3 3 1.3',
  bike: 'M5.5 19a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M18.5 19a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M5.5 15.5l4-7h6l3 7 M9.5 8.5l3 7 3-7 M8 8.5h3 M15.5 8.5L14.5 5H17',
  straight: 'M12 20V5 M6.5 10.5L12 5l5.5 5.5',
  left: 'M19 20v-6a4 4 0 0 0-4-4H5 M10 5l-5 5 5 5',
  right: 'M5 20v-6a4 4 0 0 1 4-4h10 M14 5l5 5-5 5',
  slightLeft: 'M16 21v-7L6.5 4.5 M6.5 11.5v-7h7',
  slightRight: 'M8 21v-7l9.5-9.5 M17.5 11.5v-7h-7',
  around: 'M7 20V9a5 5 0 0 1 10 0v7 M13 12.5l4 4 4-4',
  door: 'M6 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17 M3 21h18 M14 12v.01',
  stairs: 'M3 20h4.5v-4.5H12V11h4.5V6.5H21',
  elevator: 'M5 3h14v18H5z M9 10l3-3 3 3 M9 14l3 3 3-3',
  // Building categories: one picture per meaning, also on the legend and the building card.
  academic: 'M2 9l10-5 10 5-10 5z M6 11v5c0 1.5 3 3 6 3s6-1.5 6-3v-5 M22 9v6',
  student: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M2 21v-1a6 6 0 0 1 12 0v1 M16 3.5a4 4 0 0 1 0 7.5 M22 21v-1a6 6 0 0 0-4-5.6',
  administration: 'M3 8h18v12H3z M8 8V5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v3 M3 13h18',
  outdoor: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M5.6 5.6c3.5 3.5 3.5 9.3 0 12.8 M18.4 5.6c-3.5 3.5-3.5 9.3 0 12.8 M3 12h18',
  misc: 'M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z M12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  residence: 'M3 19V6 M3 15h18 M21 19v-6a2 2 0 0 0-2-2h-8v4 M7 12a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z',
  greek: 'M3 9l9-5 9 5z M5 9v9 M9.5 9v9 M14.5 9v9 M19 9v9 M3 20h18',
  apartment: 'M5 21V4h10v17 M15 9h4v12 M3 21h18 M8.5 8h3 M8.5 12h3 M8.5 16h3',
} satisfies Record<string, string> & Record<PoiCategory, string>;

export type IconName = keyof typeof PATHS;

/** A small UI icon. Decorative: the button around one carries the accessibility label. */
export function Icon({ name, color, size = 20 }: { name: IconName; color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <Path d={PATHS[name]} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}
