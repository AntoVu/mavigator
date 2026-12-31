import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { G, Polygon, Rect, Text as SvgText } from 'react-native-svg';

import { BuildingFootprint } from '@/components/map/building-footprint';
import { LotFootprint } from '@/components/map/lot-footprint';
import { poiLines } from '@/components/map/map-markup';
import { ABBREVIATION_PX, NAME_PX } from '@/components/map/map-labels';
import { PoiMarker } from '@/components/map/poi-marker';
import { projectCoordinate, projectPath } from '@/components/map/projection';
import { streetLabels } from '@/components/map/street-labels';
import { StreetLine } from '@/components/map/street-line';
import type { usePanZoom } from '@/components/map/use-pan-zoom';
import { CAMPUS_VIEWBOX } from '@/constants/campus';
import { ROUTE_COLORS } from '@/constants/routing';
import { isMotorcycleStall } from '@/constants/parking-permits';
import { CAMPUS_LOTS } from '@/data/campus-lots';
import { CLOSURES } from '@/data/closures';
import { CAMPUS_STREETS } from '@/data/campus-streets';
import { useTheme } from '@/hooks/use-theme';
import type { CampusLot, PointOfInterest } from '@/types/map';

/**
 * The campus map's shapes and names, for the native builds. The website draws map-layers.web.tsx, which
 * must look the same: a change to one belongs in the other (and in map-style.ts).
 */
export type MapLayerProps = {
  pois: PointOfInterest[];
  /** Buildings in gray. */
  muted: boolean;
  getLotColor?: (lot: CampusLot) => string | undefined;
  isLotRestricted?: (lot: CampusLot) => boolean;
  /** The route color of a building or lot the route starts or ends at. */
  endColor: (id: string) => string | undefined;
  /** Screen pixels per map unit. */
  unitPx: number;
  /** The names that fit at this zoom (label-placement.ts). */
  shownLabels: ReadonlySet<string>;
  onPressPoi?: (poi: PointOfInterest) => void;
  onPressLot?: (lot: CampusLot) => void;
  /** The ground, away from any building or lot. */
  onPressLand?: () => void;
};

export type MapCanvasProps = {
  /** The drawing's size at scale 1. */
  size: { width: number; height: number };
  /** The pan and zoom (usePanZoom). */
  animatedStyle: ReturnType<typeof usePanZoom>['animatedStyle'];
  layers: MapLayerProps;
  /** Drawn over the shapes and under the building names, in map units: the route, crowds, where you are. */
  children?: ReactNode;
  /** Drawn over everything. */
  badges?: ReactNode;
};

/** The whole drawing: the shapes, then `children`, then the building names, then `badges`. */
export function MapCanvas({ size, animatedStyle, layers, children, badges }: MapCanvasProps) {
  const theme = useTheme();
  return (
    <Animated.View style={[styles.surface, animatedStyle]}>
      {/* Rendered at `size` (cover-fit, aspect-correct) instead of "100%"/slice: see getCoverSize()'s
          comment for why that's what makes the cropped edges of the campus reachable by panning. */}
      <Svg style={{ flexShrink: 0 }} width={size.width} height={size.height} viewBox={`0 0 ${CAMPUS_VIEWBOX.width} ${CAMPUS_VIEWBOX.height}`}>
        <Rect x={0} y={0} width={CAMPUS_VIEWBOX.width} height={CAMPUS_VIEWBOX.height} fill={theme.backgroundElement} onPress={layers.onPressLand} />
        <MapBase {...layers} />
        {children}
        <MapNames {...layers} />
        {badges}
      </Svg>
    </Animated.View>
  );
}

/** For the website only (map-layers.web.tsx): here the names are part of the one drawing. */
export const moveNames = (_frame: unknown, _view: { x: number; y: number; zoom: number; width: number; height: number }, _settle?: boolean) => {};
export const settleOutlines = (_frame: unknown, _zoom: number) => {};

const STREET_LABELS = streetLabels(CAMPUS_STREETS);
const STREET_PX = 10;

function MapBase({ pois, muted, getLotColor, isLotRestricted, endColor, unitPx, shownLabels, onPressPoi, onPressLot }: MapLayerProps) {
  const theme = useTheme();
  return (
    <>
      {/* Layer order matters: streets, then lots, then building shapes. */}
      {CAMPUS_STREETS.map((street) => (
        <StreetLine key={street.id} points={projectPath(street.path)} />
      ))}
      {CAMPUS_LOTS.map((lot) => (
        <LotFootprint
          key={lot.id}
          label={lot.label}
          outlines={lot.footprints.map(projectPath)}
          center={projectCoordinate(lot.labelAt ?? lot.coordinate)}
          color={getLotColor?.(lot)}
          restricted={isLotRestricted?.(lot)}
          highlightColor={endColor(lot.id)}
          dot={isMotorcycleStall(lot.id)}
          unitPx={unitPx}
          showLabel={shownLabels.has(lot.id)}
          onPress={onPressLot ? () => onPressLot(lot) : undefined}
        />
      ))}
      {/* A building drawn as several outlines is still one POI: every outline opens it. */}
      {pois.flatMap((poi) =>
        poi.footprints.map((outline, index) => (
          <BuildingFootprint
            key={`${poi.id}-footprint-${index}`}
            poi={poi}
            points={projectPath(outline)}
            onPress={onPressPoi}
            muted={muted}
            highlightColor={endColor(poi.id)}
            unitPx={unitPx}
          />
        ))
      )}
      {CLOSURES.map((closure) => (
        <Polygon
          key={closure.id}
          pointerEvents="none"
          points={projectPath(closure.area).map((p) => `${p.x},${p.y}`).join(' ')}
          fill={ROUTE_COLORS.closed}
          fillOpacity={0.16}
          stroke={ROUTE_COLORS.closed}
          strokeWidth={1.5 / unitPx}
          strokeDasharray={[5 / unitPx, 4 / unitPx]}
          strokeLinejoin="round"
        />
      ))}
      {/* Above the shapes (a lot can cover its street), below everything that matters more. */}
      {STREET_LABELS.map((label) => (
        <G key={label.key}>
          <SvgText
            x={label.x}
            y={label.y}
            transform={`rotate(${label.angle} ${label.x} ${label.y})`}
            fontSize={STREET_PX / unitPx}
            fontWeight="500"
            fill={theme.textSecondary}
            textAnchor="middle"
            alignmentBaseline="central">
            {label.text}
          </SvgText>
        </G>
      ))}
    </>
  );
}

function MapNames({ pois, muted, endColor, unitPx, shownLabels, onPressPoi }: MapLayerProps) {
  return (
    <>
      {pois.map((poi) => {
        const { x, y } = projectCoordinate(poi.labelAt ?? poi.coordinate);
        const lines = poiLines(poi);
        return (
          <PoiMarker
            key={poi.id}
            poi={poi}
            x={x}
            y={y}
            onPress={onPressPoi}
            muted={muted && !endColor(poi.id)}
            showDot={poi.footprints.length === 0}
            unitPx={unitPx}
            lines={shownLabels.has(poi.id) ? lines : undefined}
            fontPx={lines.length === 1 && poi.abbreviation ? ABBREVIATION_PX : NAME_PX}
          />
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  surface: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
