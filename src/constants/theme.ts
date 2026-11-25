// The app's design tokens. Read them through useTheme() rather than importing Colors directly,
// so components follow the light/dark choice from Settings > Theme.

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    // Near-black rather than pure black: softer on white, still 18:1.
    text: '#0F1419',
    background: '#ffffff',
    backgroundElement: '#F2F3F5',
    backgroundSelected: '#E4E6EA',
    // Anything floating over the map: search, chips, drawers, the legend.
    surface: '#ffffff',
    // 5.6:1 on backgroundElement, so secondary text passes WCAG AA on cards too.
    textSecondary: '#5B616B',
    // Hairlines: card edges, dividers, unselected chips.
    border: '#DDE0E5',
    // UTA blue and a deeper red: both pass WCAG AA (4.5:1) as text on white and on the cards.
    primary: '#0064B1',
    // Text and icons on a primary fill.
    onPrimary: '#ffffff',
    danger: '#C62828',
  },
  dark: {
    text: '#F2F4F7',
    // Near-black, not #000: the cards and the map sit just above it instead of floating on a void.
    background: '#111214',
    backgroundElement: '#1C1D21',
    backgroundSelected: '#2A2C31',
    surface: '#24262B',
    textSecondary: '#A8ADB5',
    border: '#2E3036',
    // A lighter UTA blue: 7:1 as text on the cards. Too light for white text, hence onPrimary.
    primary: '#6AABFF',
    onPrimary: '#04182F',
    // Lighter red: 5.7:1 on the dark cards (the old red was 3.8:1).
    danger: '#FF6B6B',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;
