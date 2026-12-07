import { Circle, G, Text as SvgText, TSpan } from 'react-native-svg';

import { keepLabelSize, labelHalo } from '@/components/map/label-halo';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import type { PoiCategory, PointOfInterest } from '@/types/map';

/**
 * Building colors, each with a meaning, and kept off the colors the app already uses for something
 * else (blue: you and buttons; green and red: a route's ends; amber: crowds).
 * Academic is ink indigo (learning, the most common, so the calmest), student life UTA orange
 * (where people gather), athletics and recreation teal (turf and pools), offices and services slate
 * (official business), homes one rose family (residence halls raspberry, Greek houses plum, apartments
 * mauve), and anything else stone. Light shades reach 4.5:1 on the light map, dark ones on the dark.
 */
export const POI_CATEGORY_COLORS: Record<'light' | 'dark', Record<PoiCategory, string>> = {
  light: {
    academic: '#3B4CB8',
    student: '#B8470B',
    administration: '#4A5668',
    outdoor: '#0B7268',
    misc: '#6E6760',
    residence: '#B0245A',
    greek: '#8A2A9E',
    apartment: '#8F4A6E',
  },
  dark: {
    academic: '#A9B6FF',
    student: '#FF9A55',
    administration: '#A9B4C4',
    outdoor: '#3CD3C0',
    misc: '#A9A29B',
    residence: '#FF85B0',
    greek: '#E39BF2',
    apartment: '#E2A6C6',
  },
};

/** The category colors for the current theme. */
export function useCategoryColors(): Record<PoiCategory, string> {
  return POI_CATEGORY_COLORS[useColorScheme() === 'dark' ? 'dark' : 'light'];
}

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
  const categoryColors = useCategoryColors();
  const fontSize = fontPx / unitPx;
  const lineHeight = fontSize * 1.15;
  // The block of lines is centered on the point (or sits under the dot).
  const firstY = showDot ? y + 7 / unitPx + fontSize : y - ((lines?.length ?? 1) - 1) * lineHeight / 2 + fontSize * 0.35;

  return (
    <G onPress={onPress ? () => onPress(poi) : undefined} {...keepLabelSize(x, y)}>
      {showDot && (
        <Circle
          cx={x}
          cy={y}
          r={4 / unitPx}
          fill={muted ? theme.textSecondary : categoryColors[poi.category]}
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
