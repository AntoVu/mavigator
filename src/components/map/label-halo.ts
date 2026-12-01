import { Platform } from 'react-native';

/**
 * A thin outline in the map's color behind a label, so it stays readable over outlines and routes.
 * Web only: it relies on CSS paint-order (+html.tsx) to draw the stroke under the fill, which
 * react-native-svg on a phone doesn't do. `width` is in the label's own units.
 */
export function labelHalo(color: string, width: number) {
  return Platform.OS === 'web' ? { stroke: color, strokeWidth: width, strokeOpacity: 0.9, strokeLinejoin: 'round' as const } : {};
}
