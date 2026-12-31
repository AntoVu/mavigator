/**
 * The part of react-native-svg this app uses, for the website: the browser's own SVG elements, with no
 * component of their own in between (see reanimated.tsx for how Metro picks this on web). The library
 * wraps every shape in a class component with touch handling, which a map of hundreds of shapes paid
 * for on each render.
 */
import { createElement, type CSSProperties, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';

type ShapeProps = { style?: unknown; onPress?: () => void; testID?: string; strokeDasharray?: unknown; children?: ReactNode } & Record<string, unknown>;

function shape(tag: string) {
  const Shape = ({ style, onPress, testID, strokeDasharray, ...props }: ShapeProps) =>
    createElement(tag, {
      ...props,
      ...(style ? { style: StyleSheet.flatten(style as never) as CSSProperties } : null),
      ...(onPress ? { onClick: onPress } : null),
      ...(testID ? { 'data-testid': testID } : null),
      ...(strokeDasharray ? { strokeDasharray: Array.isArray(strokeDasharray) ? strokeDasharray.join(' ') : strokeDasharray } : null),
    });
  Shape.displayName = tag;
  return Shape;
}

export const Svg = shape('svg');
export const Circle = shape('circle');
export const G = shape('g');
export const Line = shape('line');
export const Path = shape('path');
export const Polygon = shape('polygon');
export const Polyline = shape('polyline');
export const Rect = shape('rect');
export const Text = shape('text');
export const TSpan = shape('tspan');
export default Svg;
