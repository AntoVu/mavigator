import { Circle, G, Polygon, Text as SvgText } from 'react-native-svg';

import { keepLabelSize, labelHalo } from '@/components/map/label-halo';

import { useTheme } from '@/hooks/use-theme';

/** A lot name's size on screen, in pixels; label-placement.ts sizes its box from this. */
export const LOT_FONT_PX = 11;

type LotFootprintProps = {
  label: string;
  /**
   * Every outline of the lot, already projected to SVG points (see CampusMapView).
   */
  outlines: { x: number; y: number }[][];
  /** Projected centroid, for the label. */
  center: { x: number; y: number };
  /**
   * Highlight color used by the Parking tab.
   */
  color?: string;
  /** May not park here: a dashed outline and a faint fill, so it doesn't rely on red alone. */
  restricted?: boolean;
  /** A route's start or destination: a thick outline in that color over the fill. */
  highlightColor?: string;
  /** Too small to see or name: a dot at the center instead of the label. */
  dot?: boolean;
  onPress?: () => void;
  /** Screen pixels per map unit: outline, dot and label keep one size on screen. */
  unitPx: number;
  /** Whether the label won its spot at this zoom (label-placement.ts). */
  showLabel: boolean;
};

export function LotFootprint({
  label,
  outlines,
  center,
  color,
  restricted,
  highlightColor,
  dot,
  onPress,
  unitPx,
  showLabel,
}: LotFootprintProps) {
  const theme = useTheme();

  const drawable = outlines.filter((points) => points.length >= 3);

  if (drawable.length === 0) {
    return null;
  }

  const shapeColor = color ?? highlightColor ?? theme.textSecondary;
  const filled = !!(color ?? highlightColor);

  return (
    <G onPress={onPress}>
      {drawable.map((points, index) => (
        <Polygon
          key={index}
          points={points.map((p) => `${p.x},${p.y}`).join(' ')}
          fill={shapeColor}
          fillOpacity={restricted && !highlightColor ? 0.15 : filled ? 0.5 : 0.18}
          stroke={highlightColor ?? shapeColor}
          strokeOpacity={filled ? 1 : 0.5}
          strokeWidth={(highlightColor ? 3 : restricted ? 1.5 : 1) / unitPx}
          strokeDasharray={restricted && !highlightColor ? [4 / unitPx, 3 / unitPx] : undefined}
          strokeLinejoin="round"
        />
      ))}

      {dot ? (
        <Circle
          cx={center.x}
          cy={center.y}
          r={4 / unitPx}
          {...keepLabelSize(center.x, center.y)}
          fill={shapeColor}
          fillOpacity={filled ? 0.9 : 0.5}
          stroke={highlightColor ?? theme.background}
          strokeWidth={(highlightColor ? 2 : 1) / unitPx}
        />
      ) : showLabel ? (
        <SvgText
          x={center.x}
          y={center.y}
          fontSize={LOT_FONT_PX / unitPx}
          fontWeight={filled ? '600' : '500'}
          fill={filled ? theme.text : theme.textSecondary}
          textAnchor="middle"
          alignmentBaseline="middle"
          {...keepLabelSize(center.x, center.y)}
          {...labelHalo(theme.backgroundElement, 3 / unitPx)}>
          {label}
        </SvgText>
      ) : null}
    </G>
  );
}