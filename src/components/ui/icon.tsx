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
