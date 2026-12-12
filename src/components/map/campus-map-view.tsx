import { useIsFocused } from 'expo-router';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedReaction } from 'react-native-reanimated';
import Svg, { Circle, G, Rect, Text as SvgText } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { BuildingFootprint } from '@/components/map/building-footprint';
import { overlaySurface } from '@/components/map/map-legend';
import { OVERLAY_EDGE } from '@/components/map/map-overlays';
import { keepLabelSize, labelHalo } from '@/components/map/label-halo';
import { placeLabels, wrapLabel, type LabelCandidate } from '@/components/map/label-placement';
import { LOT_FONT_PX, LotFootprint } from '@/components/map/lot-footprint';
import { containerPointToViewBox, getCoverSize } from '@/components/map/map-geometry';
import {
  fitViewport,
  focusViewport,
  getContentBounds,
  mapViewportStore,
  transformFromViewport,
  viewportFromTransform,
} from '@/components/map/map-viewport';
import { PoiMarker } from '@/components/map/poi-marker';
import '@/components/map/quiet-svg-responder-warning';
import { projectCoordinate, projectPath, unprojectPoint } from '@/components/map/projection';
import { RouteOverlay } from '@/components/map/route-overlay';
import { streetLabels } from '@/components/map/street-labels';
import { StreetLine } from '@/components/map/street-line';
import { ThemedText } from '@/components/themed-text';
import { UserLocationMarker } from '@/components/map/user-location-marker';
import { createTapGuard } from '@/components/map/tap-guard';
import { usePanZoom } from '@/components/map/use-pan-zoom';
import { CAMPUS_CORE_POI_IDS, CAMPUS_VIEWBOX } from '@/constants/campus';
import { isMotorcycleStall } from '@/constants/parking-permits';
import { ROUTE_COLORS } from '@/constants/routing';
import { CAMPUS_LOTS } from '@/data/campus-lots';
import { CAMPUS_POIS } from '@/data/campus-pois';
import { CAMPUS_STREETS } from '@/data/campus-streets';
import { useHasHydrated } from '@/hooks/use-has-hydrated';
import { useTheme } from '@/hooks/use-theme';
import { useWideLayout } from '@/hooks/use-wide-layout';
import { AMENITY_BADGE_COLOR, AMENITY_BADGE_TEXT } from '@/routing/amenities';
import type { CampusLot, Coordinate, PointOfInterest } from '@/types/map';

/** The main roads' names, faded: placed once, since the streets never change while the app runs. */
const STREET_LABELS = streetLabels(CAMPUS_STREETS);

const CAMPUS_CORE_POIS = CAMPUS_POIS.filter((poi) => CAMPUS_CORE_POI_IDS.includes(poi.id));

// Label sizes on screen, in pixels: an abbreviation ("NH", "ΔΖ"), a full name, a street.
const ABBREVIATION_PX = 13;
const NAME_PX = 11.5;
const STREET_PX = 10;
/** Which labels win a collision first: teaching buildings, then offices and halls, and so on. */
const CATEGORY_RANK: Record<PointOfInterest['category'], number> = {
  academic: 6,
  student: 5,
  administration: 5,
  residence: 4,
  misc: 4,
  greek: 3,
  apartment: 3,
  outdoor: 2,
};

/** A shape's bounding-box area in map units: within a rank, bigger places keep their labels. */
function boxArea(rings: Coordinate[][]): number {
  const points = rings.flatMap(projectPath);
  if (points.length === 0) return 0;
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  return (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys));
}

/** What each building shows: its abbreviation, else its name on up to two lines. */
function poiLines(poi: PointOfInterest): string[] {
  return poi.abbreviation && poi.footprints.length > 0 ? [poi.abbreviation] : wrapLabel(poi.name);
}

type CampusMapViewProps = {
  pois: PointOfInterest[];
  /** Omit to make buildings non-interactive (e.g. the Parking tab). */
  onSelectPoi?: (poi: PointOfInterest) => void;
  onSelectLot?: (lot: CampusLot) => void;
  /** Gray out buildings and their labels so parking lots are the focus. */
  mutedBuildings?: boolean;
  /**
   * Highlight color per parking lot. Return undefined (or omit the prop) for
   * the neutral gray lot look. The Parking tab uses this to color lots by permit.
   */
  getLotColor?: (lot: CampusLot) => string | undefined;
  /** Lots the chosen pass may not use now: drawn dashed (Parking tab). */
  isLotRestricted?: (lot: CampusLot) => boolean;
  /**
   * A walking route to draw over the map, as the line's coordinates (RoutePlan.path from
   * @/routing/route). Omit for no route.
   */
  route?: Coordinate[];
  /**
   * Called with the coordinate under a long press. The Map tab uses it to drop a pin, which
   * stands in for a GPS fix when testing away from campus.
   */
  onLongPressCoordinate?: (coordinate: Coordinate) => void;
  /** Draws a "you are here" dot. Omit to draw none. */
  userLocation?: { coordinate: Coordinate; pinned: boolean };
  /**
   * The building or lot ids (POI or lot) a route starts and ends at, lit up in the route's
   * start and destination colors. Every screen that draws a route passes this.
   */
  routeEnds?: { start?: string; destination?: string };
  /** Places busy right now (Avoid crowds), shaded amber under the route. */
  crowdZones?: { bounds: { north: number; south: number; west: number; east: number } }[];
  /** Buildings to badge with a letter, e.g. those with a vending machine while the search shows "vending". */
  badges?: { poiIds: string[]; glyph: string };
  /** A building to glide to (the Map tab's search); `onFlyEnd` runs when it gets there. */
  flyTo?: PointOfInterest | null;
  onFlyEnd?: () => void;
};

// A hand-authored SVG campus map rather than a native map SDK: no API key, works in Expo Go.
// Coordinates stay real-world-shaped ({ lat, lng }) so a later engine swap doesn't mean
// re-authoring the data. Shared by the Map and Parking tabs: extend the props rather than
// copying this, so a fix lands in both.
/** The last real size a campus map measured; see containerSize. */
let lastContainerSize: { width: number; height: number } | null = null;

export function CampusMapView({
  pois,
  onSelectPoi,
  onSelectLot,
  mutedBuildings = false,
  getLotColor,
  isLotRestricted,
  route,
  onLongPressCoordinate,
  userLocation,
  routeEnds,
  crowdZones,
  flyTo,
  onFlyEnd,
  badges,
}: CampusMapViewProps) {
  const theme = useTheme();
  const wide = useWideLayout();
  const endColor = (id: string) =>
    id === routeEnds?.destination ? ROUTE_COLORS.destination : id === routeEnds?.start ? ROUTE_COLORS.start : undefined;
  // The pre-rendered page has no window (width 0); hydration must draw the same, or React throws the
  // page away (#418): every stroke, font and label is sized from this.
  const hydrated = useHasHydrated();
  const { width: realWindowWidth } = useWindowDimensions();
  const windowWidth = hydrated ? realWindowWidth : 0;
  // A new map starts at the last map's size (both tabs' maps fill the same area) and the shared view,
  // so its first paint is already lined up: a freshly mounted map can't be moved before that paint.
  // The very first map starts from a guess; the shared view must not be decided from it.
  const [containerSize, setContainerSize] = useState(() => lastContainerSize ?? { width: windowWidth, height: windowWidth });
  const [hasLayout, setHasLayout] = useState(lastContainerSize !== null);
  const [initialTransform] = useState(() => {
    const viewport = mapViewportStore.get();
    return viewport && lastContainerSize ? transformFromViewport(viewport, lastContainerSize) : undefined;
  });
  const baseSize = getCoverSize(containerSize);
  // A hidden tab lays out at 0x0; keeping the last real size lets it reopen already lined up.
  const setLayout = (width: number, height: number) => {
    if (width <= 0 || height <= 0) return;
    lastContainerSize = { width, height };
    setContainerSize((size) => (size.width === width && size.height === height ? size : { width, height }));
    setHasLayout(true);
  };
  // Plain numbers (not the objects above) so the gesture worklets capture
  // simple values: see getMaxTranslate().
  const baseWidth = baseSize.width;
  // The zoom as screen pixels per map unit, updated when a gesture ends: labels and outlines are
  // drawn at one size on screen from it (they grow with a pinch, then settle).
  const [zoomScale, setZoomScale] = useState(initialTransform?.scale ?? 1);
  // The page pre-rendered at build time has no window (width 0): fall back to 1 rather than divide by 0.
  const unitPx = (baseWidth / CAMPUS_VIEWBOX.width) * zoomScale || 1;
  const baseHeight = baseSize.height;
  const containerWidth = containerSize.width;
  const containerHeight = containerSize.height;

  // Swallows the press react-native-svg fires when a drag ends over a shape (see tap-guard.ts).
  // In state so one guard instance lives for the component's whole life.
  const [tapGuard] = useState(createTapGuard);

  // Runs on the JS thread when a pan/pinch ends: closes the tap guard's window
  // and remembers where the map ended up, so the other tab's map opens there.
  const handleGestureEnd = (endScale: number, endX: number, endY: number) => {
    tapGuard.gestureEnded();
    setZoomScale(endScale);
    mapViewportStore.set(
      viewportFromTransform(
        { scale: endScale, translateX: endX, translateY: endY },
        containerSize
      )
    );
  };
  const handlePoiPress = (poi: PointOfInterest) => {
    if (tapGuard.shouldSuppressPress()) {
      return;
    }
    onSelectPoi?.(poi);
  };
  const handleLotPress = (lot: CampusLot) => {
  if (tapGuard.shouldSuppressPress()) {
    return;
  }

  onSelectLot?.(lot);
};
  // Without a select handler, buildings aren't interactive at all.
  const poiPressHandler = onSelectPoi ? handlePoiPress : undefined;
  const lotPressHandler = onSelectLot ? handleLotPress : undefined;

  const { panGesture, pinchGesture, animatedStyle, applyTransform, animateTransform, wheelRef, zoomBy, scale, translateX, translateY } =
    usePanZoom({
      baseWidth,
      baseHeight,
      containerWidth,
      containerHeight,
      initialTransform,
      // Zoomed all the way out, the whole map just fits: further only shrinks campus into the middle.
      minScale: Math.min(containerWidth / baseWidth, containerHeight / baseHeight),
      onGestureStart: tapGuard.gestureStarted,
      onGestureEnd: handleGestureEnd,
    });

  // Long press drops a pin wherever the finger was. It runs through the same tap guard as a
  // building press, so finishing a pan with a pause does not also drop one.
  const handleLongPress = (x: number, y: number) => {
    if (tapGuard.shouldSuppressPress()) return;
    // Held like a gesture until release, so the press that follows doesn't also open a building.
    tapGuard.gestureStarted();
    onLongPressCoordinate?.(unprojectPoint({ x, y }));
  };

  const longPressGesture = Gesture.LongPress()
    .minDuration(500)
    .maxDistance(12)
    .onStart((event) => {
      const point = containerPointToViewBox({
        x: event.x,
        y: event.y,
        scale: scale.get(),
        translateX: translateX.get(),
        translateY: translateY.get(),
        baseWidth,
        baseHeight,
        containerWidth,
        containerHeight,
      });
      scheduleOnRN(handleLongPress, point.x, point.y);
    })
    .onEnd(() => {
      scheduleOnRN(tapGuard.gestureEnded);
    });

  const composedGesture = onLongPressCoordinate
    ? Gesture.Simultaneous(panGesture, pinchGesture, longPressGesture)
    : Gesture.Simultaneous(panGesture, pinchGesture);

  // Every map shows the view remembered in mapViewportStore, so the Map and
  // Parking tabs stay on the same spot. The first map to be measured starts on
  // the core of campus (CAMPUS_CORE_POI_IDS). Declared after the gestures on purpose:
  // react-hooks/immutability rejects writing a shared value in a gesture
  // callback if an earlier effect used it.
  const isFocused = useIsFocused();
  // On web, onLayout arrives after the browser paints, so a tab switch showed a frame or more of
  // the old view before the shared one. Measuring here (and applying below in a layout effect)
  // lines the map up before the first paint.
  useLayoutEffect(() => {
    const element = wheelRef.current as unknown as HTMLElement | null;
    if (Platform.OS !== 'web' || !isFocused || !element) return;
    const { width, height } = element.getBoundingClientRect();
    if (width > 0 && height > 0) setLayout(width, height);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFocused]);
  useLayoutEffect(() => {
    if (!isFocused || !hasLayout) {
      return;
    }
    const container = { width: containerWidth, height: containerHeight };
    const viewport = mapViewportStore.getOrInit(() =>
      fitViewport(getContentBounds(CAMPUS_CORE_POIS, []), container)
    );
    const transform = transformFromViewport(viewport, container);
    applyTransform(transform);
    // Labels sized for this view before the first paint (the view store can't be subscribed to).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setZoomScale(transform.scale);
    // applyTransform only writes shared values, so it is left out of the dependencies.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFocused, hasLayout, containerWidth, containerHeight]);

  // Web: between redraws (zoomScale changes when a gesture ends), labels are scaled by
  // --label-k = drawn zoom / current zoom every frame, so they keep one size on screen mid-pinch
  // without redrawing the map (keepLabelSize). Which labels show still updates on release.
  const drawnZoom = useRef(zoomScale);
  const setLabelScale = (current: number) => {
    const element = wheelRef.current as unknown as HTMLElement | null;
    element?.style.setProperty('--label-k', String(drawnZoom.current / current));
  };
  useLayoutEffect(() => {
    if (Platform.OS !== 'web') return;
    drawnZoom.current = zoomScale;
    setLabelScale(scale.get());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoomScale]);
  useAnimatedReaction(
    () => scale.get(),
    (current, previous) => {
      if (Platform.OS === 'web' && current !== previous) scheduleOnRN(setLabelScale, current);
    }
  );

  // Glide to a searched building. The destination is saved before the glide starts, so if the
  // view resizes on the way (iOS closing the keyboard) the effect above lands there too, and the
  // other tab's map opens there.
  useEffect(() => {
    if (!flyTo || !isFocused || !hasLayout) return;
    const container = { width: containerWidth, height: containerHeight };
    const target = transformFromViewport(focusViewport(flyTo, mapViewportStore.get(), container), container);
    mapViewportStore.set(viewportFromTransform(target, container));
    animateTransform(target, () => {
      setZoomScale(target.scale);
      onFlyEnd?.();
    });
    // Only a new building starts a glide; the rest are read as they are then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flyTo]);

  // Every building and lot name that could be drawn; a route's ends always are. On the Parking tab
  // (lots colored) lot names outrank buildings.
  const lotsFirst = !!getLotColor;
  const startId = routeEnds?.start;
  const destinationId = routeEnds?.destination;
  const labelCandidates = useMemo((): LabelCandidate[] => {
    const forced = (id: string) => id === startId || id === destinationId;
    return [
      ...pois.map((poi) => {
        const { x, y } = projectCoordinate(poi.labelAt ?? poi.coordinate);
        const lines = poiLines(poi);
        return {
          id: poi.id,
          x,
          y,
          lines,
          fontPx: lines.length === 1 && poi.abbreviation ? ABBREVIATION_PX : NAME_PX,
          priority: (lotsFirst ? 0 : 10) + CATEGORY_RANK[poi.category] + Math.min(boxArea(poi.footprints), 1e6) / 1e6,
          force: forced(poi.id),
        };
      }),
      ...CAMPUS_LOTS.filter((lot) => !isMotorcycleStall(lot.id)).map((lot) => {
        const { x, y } = projectCoordinate(lot.labelAt ?? lot.coordinate);
        return {
          id: lot.id,
          x,
          y,
          lines: [lot.label],
          fontPx: LOT_FONT_PX,
          priority: (lotsFirst ? 10 : 0) + 1 + Math.min(boxArea(lot.footprints), 1e6) / 1e6,
          force: forced(lot.id),
        };
      }),
    ];
  }, [pois, lotsFirst, startId, destinationId]);
  const shownLabels = useMemo(() => placeLabels(labelCandidates, unitPx), [labelCandidates, unitPx]);

  return (
    <View
      ref={wheelRef}
      // The map's own color past its edge too, so zooming out doesn't show a frame around campus.
      style={[styles.container, { backgroundColor: theme.backgroundElement }]}
      onLayout={(event) => setLayout(event.nativeEvent.layout.width, event.nativeEvent.layout.height)}>
      {/* The detector wraps a static full-size view, with the moving map
          inside it, so gesture coordinates (focalX/Y) are container-space
          rather than the transformed map's local space. */}
      <GestureDetector gesture={composedGesture}>
        <View style={styles.gestureSurface} collapsable={false}>
        <Animated.View style={[styles.mapSurface, animatedStyle]}>
          {/* Rendered at baseSize (cover-fit, aspect-correct) instead of
              "100%"/slice: see getCoverSize()'s comment for why that's what
              makes the cropped edges of the campus reachable by panning. */}
          <Svg
            // An <svg> may shrink in a flex box: a wide window squeezed its height, drawing the campus
            // smaller than the gesture math assumes (pins landed toward the middle).
            style={{ flexShrink: 0 }}
            width={baseSize.width}
            height={baseSize.height}
            viewBox={`0 0 ${CAMPUS_VIEWBOX.width} ${CAMPUS_VIEWBOX.height}`}>
            <Rect
              x={0}
              y={0}
              width={CAMPUS_VIEWBOX.width}
              height={CAMPUS_VIEWBOX.height}
              fill={theme.backgroundElement}
            />
            {/* Layer order matters: streets, then lots, then building shapes,
                then POI dots/labels on top so text stays legible. */}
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
                onPress={lotPressHandler ? () => lotPressHandler(lot) : undefined}
              />
            ))}
            {/* A building drawn as several outlines is still one POI: every outline opens it. */}
            {pois.flatMap((poi) =>
              poi.footprints.map((outline, index) => (
                <BuildingFootprint
                  key={`${poi.id}-footprint-${index}`}
                  poi={poi}
                  points={projectPath(outline)}
                  onPress={poiPressHandler}
                  muted={mutedBuildings}
                  highlightColor={endColor(poi.id)}
                  unitPx={unitPx}
                />
              ))
            )}
            {/* Above the shapes (a lot can cover its street), below everything that matters more. */}
            {STREET_LABELS.map((label) => (
              <G key={label.key} {...keepLabelSize(label.x, label.y)}>
                <SvgText
                  x={label.x}
                  y={label.y}
                  transform={`rotate(${label.angle} ${label.x} ${label.y})`}
                  fontSize={STREET_PX / unitPx}
                  fontWeight="500"
                  fill={theme.textSecondary}
                  textAnchor="middle"
                  alignmentBaseline="central"
                  {...labelHalo(theme.backgroundElement, 3 / unitPx)}>
                  {label.text}
                </SvgText>
              </G>
            ))}
            {/* Above the shapes so the route is never hidden by a building, but below the
                POI labels so the names stay readable. */}
            {crowdZones?.map(({ bounds }) => {
              const nw = projectCoordinate({ lat: bounds.north, lng: bounds.west });
              const se = projectCoordinate({ lat: bounds.south, lng: bounds.east });
              return (
                <Rect
                  key={`${bounds.north},${bounds.west}`}
                  x={nw.x}
                  y={nw.y}
                  width={se.x - nw.x}
                  height={se.y - nw.y}
                  fill={ROUTE_COLORS.crowd}
                  fillOpacity={0.25}
                  stroke={ROUTE_COLORS.crowd}
                  strokeWidth={1.5}
                />
              );
            })}
            {route ? <RouteOverlay points={projectPath(route)} /> : null}
            {userLocation
              ? (() => {
                  const { x, y } = projectCoordinate(userLocation.coordinate);
                  return <UserLocationMarker x={x} y={y} pinned={userLocation.pinned} />;
                })()
              : null}
            {pois.map((poi) => {
              const { x, y } = projectCoordinate(poi.labelAt ?? poi.coordinate);
              return (
                <PoiMarker
                  key={poi.id}
                  poi={poi}
                  x={x}
                  y={y}
                  onPress={poiPressHandler}
                  muted={mutedBuildings && !endColor(poi.id)}
                  showDot={poi.footprints.length === 0}
                  unitPx={unitPx}
                  lines={shownLabels.has(poi.id) ? poiLines(poi) : undefined}
                  fontPx={poiLines(poi).length === 1 && poi.abbreviation ? ABBREVIATION_PX : NAME_PX}
                />
              );
            })}
            {/* Above the labels, at each building's upper right, in the report marker's orange. */}
            {badges?.poiIds.map((poiId) => {
              const poi = pois.find((candidate) => candidate.id === poiId);
              if (!poi) return null;
              const { x, y } = projectCoordinate(poi.labelAt ?? poi.coordinate);
              return (
                <G key={poiId} testID={`badge-${poiId}`}>
                  <Circle cx={x + 8} cy={y - 7} r={4.5} fill={AMENITY_BADGE_COLOR} stroke="#ffffff" strokeWidth={0.8} />
                  <SvgText
                    x={x + 8}
                    y={y - 7}
                    fontSize={badges.glyph.length > 1 ? 3.6 : 5}
                    fontWeight="700"
                    fill={AMENITY_BADGE_TEXT}
                    textAnchor="middle"
                    alignmentBaseline="central">
                    {badges.glyph}
                  </SvgText>
                </G>
              );
            })}
          </Svg>
        </Animated.View>
        </View>
      </GestureDetector>
      {/* A mouse has no pinch: zoom buttons at the lower right on a wide window (the panels are on the left). */}
      {wide ? (
        <View style={[styles.zoom, overlaySurface(theme)]}>
          {([['Zoom in', '+', ZOOM_STEP], ['Zoom out', '−', 1 / ZOOM_STEP]] as const).map(([label, glyph, factor]) => (
            <Pressable
              key={label}
              accessibilityRole="button"
              accessibilityLabel={label}
              onPress={() => zoomBy(factor)}
              style={({ hovered }: { hovered?: boolean }) => [
                styles.zoomButton,
                hovered && { backgroundColor: theme.backgroundSelected },
              ]}>
              <ThemedText style={styles.zoomGlyph}>{glyph}</ThemedText>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** How much one zoom button press zooms. */
const ZOOM_STEP = 1.5;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: 'hidden',
  },
  gestureSurface: {
    flex: 1,
  },
  zoom: {
    position: 'absolute',
    right: OVERLAY_EDGE,
    bottom: OVERLAY_EDGE,
    borderRadius: 22,
    overflow: 'hidden',
  },
  zoomButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  zoomGlyph: { fontSize: 22, lineHeight: 26 },
  mapSurface: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
