import { Platform, type ViewStyle } from 'react-native';

/**
 * A thin outline in the map's color behind a label, so it stays readable over outlines and routes.
 * Web only: it relies on CSS paint-order (+html.tsx) to draw the stroke under the fill, which
 * react-native-svg on a phone doesn't do. `width` is in the label's own units.
 */
export function labelHalo(color: string, width: number) {
  return Platform.OS === 'web' ? { stroke: color, strokeWidth: width, strokeOpacity: 0.9, strokeLinejoin: 'round' as const } : {};
}

/**
 * Keeps a label one size on screen while the map is mid-pinch or gliding (web only): it scales by
 * the map's `--label-k` (set by CampusMapView every frame, 1 once the zoom settles) about its anchor.
 */
export function keepLabelSize(x: number, y: number) {
  // A CSS transform string: react-native-web passes it through to the SVG element as is.
  const style = { transformOrigin: `${x}px ${y}px`, transform: 'scale(var(--label-k, 1))' } as unknown as ViewStyle;
  return { style: Platform.OS === 'web' ? style : undefined };
}
