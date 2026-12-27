// The app's design tokens. Read them through useTheme() rather than importing Colors directly,
// so components follow the light/dark choice from Settings > Theme.

import { Platform } from 'react-native';

export const Colors = {
  light: {
    // Near-black rather than pure black: softer on white, still 18:1.
    text: '#0F1419',
    // Off-white pages and a light-gray map, like Google and Apple Maps: pure white was glaring.
    background: '#F5F6F8',
    backgroundElement: '#EDEFF2',
    backgroundSelected: '#E1E4E8',
    // Anything floating over the map: search, chips, drawers, the legend.
    surface: '#ffffff',
    // A card, a grouped list or a text field on a page: one step above the page.
    card: '#ffffff',
    // The raised half of a segmented control, over backgroundSelected.
    thumb: '#ffffff',
    // 5.4:1 on backgroundElement, so secondary text passes WCAG AA on cards too.
    textSecondary: '#5A616B',
    // Hairlines: card edges, dividers, unselected chips.
    border: '#D9DDE3',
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
    backgroundSelected: '#33363D',
    surface: '#24262B',
    card: '#1C1D21',
    thumb: '#555962',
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

/**
 * Corner radii, one per kind of surface: a control inside a card, a card or grouped list, a panel or sheet.
 * Buttons, chips and anything floating alone over the map are pills.
 */
export const Radius = { control: 12, card: 16, panel: 20, pill: 999 } as const;

/** The smallest a tappable thing gets, as Apple (44 pt) and WCAG 2.5.5 ask. */
export const TOUCH_TARGET = 44;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;
