import { Circle, G, Text as SvgText, TSpan } from 'react-native-svg';

import { labelHalo } from '@/components/map/label-halo';

import { useTheme } from '@/hooks/use-theme';
import type { PoiCategory, PointOfInterest } from '@/types/map';

// Simple distinct colors per category kept plain on purpose (see MapLegend).
export const POI_CATEGORY_COLORS: Record<PoiCategory, string> = {
  academic: '#3C87F7',
  administration: '#8B5CF6',
  misc: '#0891B2',
  outdoor: '#65A30D',
  greek: '#DB2777',
  residence: '#2FB380',
  apartment: '#F2994A',
};

type PoiMarkerProps = {
  poi: PointOfInterest;
  x: number;
  y: number;
  /** Omit to make the marker non-interactive. */
  onPress?: (poi: PointOfInterest) => void;
  /** Gray label (and dot) instead of category colors -- de-emphasized, e.g. the Parking tab. */
  muted?: boolean;
  /**
   * Whether to draw the category-colored dot. CampusMapView passes false when the POI has a
   * footprint: at this box's building sizes a visible dot is bigger than the building it sits
   * on. POIs with only a coordinate still need it as their one marker.
   */
  showDot?: boolean;
  /** Screen pixels per map unit: labels and dots keep one size on screen. */
  unitPx: number;
  /** The label's lines, or none when another label has the spot at this zoom. */
  lines?: string[];
  /** Label size on screen, in pixels. */
  fontPx: number;
};

// The label (from label-placement.ts: an abbreviation, or the full name wrapped onto two lines) keeps
// one size on screen: `unitPx` is the zoom, screen pixels per map unit. No `lines` means another
// label won the spot at this zoom.
export function PoiMarker({ poi, x, y, onPress, muted = false, showDot = true, unitPx, lines, fontPx }: PoiMarkerProps) {
  const theme = useTheme();
  const fontSize = fontPx / unitPx;
  const lineHeight = fontSize * 1.15;
  // The block of lines is centered on the point (or sits under the dot).
  const firstY = showDot ? y + 7 / unitPx + fontSize : y - ((lines?.length ?? 1) - 1) * lineHeight / 2 + fontSize * 0.35;

  return (
    <G onPress={onPress ? () => onPress(poi) : undefined}>
      {showDot && (
        <Circle
          cx={x}
          cy={y}
          r={4 / unitPx}
          fill={muted ? theme.textSecondary : POI_CATEGORY_COLORS[poi.category]}
        />
      )}
      {lines ? (
        <SvgText
          fontSize={fontSize}
          fontWeight={poi.abbreviation && !showDot ? '700' : '600'}
          fill={muted ? theme.textSecondary : theme.text}
          textAnchor="middle"
          {...labelHalo(theme.backgroundElement, 3 / unitPx)}>
          {lines.map((line, index) => (
            <TSpan key={index} x={x} y={firstY + index * lineHeight}>
              {line}
            </TSpan>
          ))}
        </SvgText>
      ) : null}
    </G>
  );
}
