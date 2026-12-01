import { Polygon } from 'react-native-svg';

import { useCategoryColors } from '@/components/map/poi-marker';
import { useTheme } from '@/hooks/use-theme';
import type { PointOfInterest } from '@/types/map';

type BuildingFootprintProps = {
  poi: PointOfInterest;
  /** Footprint coordinates already projected to SVG points (see CampusMapView). */
  points: { x: number; y: number }[];
  /** Omit to make the shape non-interactive. */
  onPress?: (poi: PointOfInterest) => void;
  /** Draw in neutral gray instead of the category color (e.g. the Parking tab). */
  muted?: boolean;
  /** A route's start or destination: drawn in that color, muted or not. */
  highlightColor?: string;
  /** Screen pixels per map unit, so the outline keeps one width on screen at any zoom. */
  unitPx: number;
};

// Renders a building's real outline (digitized from the official campus map)
// tinted by category, underneath the PoiMarker dot/label. Tapping the shape
// itself opens the same info sheet as tapping the marker.
export function BuildingFootprint({ poi, points, onPress, muted = false, highlightColor, unitPx }: BuildingFootprintProps) {
  const theme = useTheme();
  const categoryColors = useCategoryColors();

  if (points.length < 3) {
    return null;
  }

  const color = highlightColor ?? (muted ? theme.textSecondary : categoryColors[poi.category]);
  const pointsAttr = points.map((p) => `${p.x},${p.y}`).join(' ');

  return (
    <Polygon
      points={pointsAttr}
      fill={color}
      fillOpacity={highlightColor ? 0.45 : muted ? 0.18 : 0.22}
      stroke={color}
      strokeOpacity={muted && !highlightColor ? 0.6 : 1}
      strokeWidth={(highlightColor ? 3 : muted ? 1 : 1.5) / unitPx}
      strokeLinejoin="round"
      onPress={onPress ? () => onPress(poi) : undefined}
    />
  );
}
