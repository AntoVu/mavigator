import { useIsFocused } from 'expo-router';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useAnimatedReaction } from 'react-native-reanimated';
import { Circle, G, Rect, Text as SvgText } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { overlaySurface } from '@/components/map/map-legend';
import { OVERLAY_EDGE } from '@/components/map/map-overlays';
import { placeLabels } from '@/components/map/label-placement';
import { containerPointToViewBox, getCoverSize } from '@/components/map/map-geometry';
import { labelCandidates } from '@/components/map/map-labels';
import { MapCanvas, moveNames, settleOutlines, type MapLayerProps } from '@/components/map/map-layers';
import {
  fitViewport,
  focusViewport,
  getContentBounds,
  fitInView,
  mapViewportStore,
  pannedBy,
  revealed,
  transformFromViewport,
  viewportFromTransform,
  type MapInsets,
  type MapTransform,
} from '@/components/map/map-viewport';
import '@/components/map/quiet-touch-warning';
import { projectCoordinate, projectPath, unprojectPoint } from '@/components/map/projection';
import { RouteOverlay } from '@/components/map/route-overlay';
import { Icon } from '@/components/ui/icon';
import { HOVER_FILL } from '@/components/ui/ripple';
import { LocateButton } from '@/components/map/locate-button';
import { mapCommands } from '@/components/map/map-commands';
import { UserLocationMarker } from '@/components/map/user-location-marker';
import { createTapGuard } from '@/components/map/tap-guard';
import { usePanZoom } from '@/components/map/use-pan-zoom';
import { CAMPUS_CORE_POI_IDS, CAMPUS_VIEWBOX } from '@/constants/campus';
import { ROUTE_COLORS, ROUTE_SIZES_PX } from '@/constants/routing';
import { CAMPUS_POIS } from '@/data/campus-pois';
import { useHasHydrated } from '@/hooks/use-has-hydrated';
import { useTheme } from '@/hooks/use-theme';
import { useWideLayout } from '@/hooks/use-wide-layout';
import { AMENITY_BADGE_COLOR, AMENITY_BADGE_TEXT } from '@/routing/amenities';
import type { CampusLot, Coordinate, PointOfInterest } from '@/types/map';

const CAMPUS_CORE_POIS = CAMPUS_POIS.filter((poi) => CAMPUS_CORE_POI_IDS.includes(poi.id));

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
  /** A building whose card is open: the map moves just enough to keep it out from under the card. */
  revealPoi?: PointOfInterest | null;
  /** A tap on the map away from any building or lot. */
  onPressLand?: () => void;
  /** What covers the map's edges, so a route, a searched building or the open card's building lands in the clear. */
  insets?: MapInsets;
};

const NO_INSETS: MapInsets = { top: 0, left: 0, bottom: 0 };
/** Room around a route, for its end markers and the names beside it. */
const ROUTE_PADDING = 44;
/** How close "show my location" comes: a few buildings around you. */
const LOCATE_SCALE = 2.5;

// A hand-authored SVG campus map rather than a native map SDK: no API key, works in Expo Go.
// Coordinates stay real-world-shaped ({ lat, lng }) so a later engine swap doesn't mean
// re-authoring the data. Shared by the Map and Parking tabs: extend the props rather than
// copying this, so a fix lands in both.
// What the website's map CSS and boot script find it by (map-style.ts, map-boot.ts), and its color, which
// follows the theme in CSS so the pre-rendered page is right in dark mode too. Nothing on native.
const WEB = Platform.OS === 'web';
const MAP_FRAME = WEB ? ({ dataSet: { campus: 'frame' } } as object) : {};
const MAP_COLOR = WEB ? 'var(--land)' : undefined;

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
  revealPoi,
  onPressLand,
  insets = NO_INSETS,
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

  // Set below, once there is a frame to look in.
  const settleNames = useRef((_x: number, _y: number, _scale: number) => {});

  // Runs on the JS thread when a pan/pinch ends: closes the tap guard's window
  // and remembers where the map ended up, so the other tab's map opens there.
  const handleGestureEnd = (endScale: number, endX: number, endY: number) => {
    tapGuard.gestureEnded();
    settleNames.current(endX, endY, endScale);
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
  const landPressHandler = onPressLand && (() => {
    if (!tapGuard.shouldSuppressPress()) onPressLand();
  });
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

  // Web: the names are a layer of their own beside the drawing (map-layers.web.tsx), moved with it every
  // frame so they keep one size on screen mid-pinch without the map being redrawn. Which labels show, and
  // the outlines' width, still update on release.
  const placeNames = (x: number, y: number, currentScale: number, settle = false) => {
    const frame = wheelRef.current as unknown as HTMLElement | null;
    // Not from the guess before the first measure: the page's boot script already placed them.
    if (Platform.OS !== 'web' || !frame || !hasLayout) return;
    moveNames(frame, {
      x: containerWidth / 2 + x,
      y: containerHeight / 2 + y,
      zoom: (baseWidth / CAMPUS_VIEWBOX.width) * currentScale,
      width: containerWidth,
      height: containerHeight,
    }, settle);
  };
  useLayoutEffect(() => {
    settleNames.current = (x, y, currentScale) => placeNames(x, y, currentScale, true);
  });
  useLayoutEffect(() => {
    if (Platform.OS !== 'web' || !hasLayout) return;
    settleOutlines(wheelRef.current as unknown as HTMLElement, unitPx);
    placeNames(translateX.get(), translateY.get(), scale.get(), true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unitPx, containerWidth, containerHeight, hasLayout]);
  useAnimatedReaction(
    () => ({ x: translateX.get(), y: translateY.get(), scale: scale.get() }),
    (now) => {
      if (Platform.OS === 'web') scheduleOnRN(placeNames, now.x, now.y, now.scale);
    }
  );

  const glideTo = (target: MapTransform, onDone?: () => void) => {
    mapViewportStore.set(viewportFromTransform(target, { width: containerWidth, height: containerHeight }));
    animateTransform(target, () => {
      setZoomScale(target.scale);
      onDone?.();
    });
  };

  // Glide to a searched building. The destination is saved before the glide starts, so if the
  // view resizes on the way (iOS closing the keyboard) the effect above lands there too, and the
  // other tab's map opens there.
  useEffect(() => {
    if (!flyTo || !isFocused || !hasLayout) return;
    const container = { width: containerWidth, height: containerHeight };
    glideTo(
      pannedBy(
        transformFromViewport(focusViewport(flyTo, mapViewportStore.get(), container), container),
        insets.left / 2,
        (insets.top - insets.bottom) / 2,
        container
      ),
      onFlyEnd
    );
    // Only a new building starts a glide; the rest are read as they are then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flyTo]);

  useEffect(() => {
    if (!revealPoi || !isFocused || !hasLayout) return;
    const now = { scale: scale.get(), translateX: translateX.get(), translateY: translateY.get() };
    const target = revealed(getContentBounds([revealPoi], []), now, { width: containerWidth, height: containerHeight }, insets);
    if (target.translateX !== now.translateX || target.translateY !== now.translateY) glideTo(target);
    // Only another building moves the map; opening its floor plan doesn't.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revealPoi]);

  // A new route is shown whole, once: from then on the map stays where it was put, even as the walk goes on.
  const routeKey = route && route.length > 1 ? `${routeEnds?.start ?? 'here'}>${routeEnds?.destination ?? ''}` : null;
  useEffect(() => {
    if (!routeKey || !route || !isFocused || !hasLayout) return;
    const points = projectPath(route);
    const [xs, ys] = [points.map(({ x }) => x), points.map(({ y }) => y)];
    const bounds = { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
    glideTo(fitInView(bounds, { width: containerWidth, height: containerHeight }, insets, ROUTE_PADDING));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeKey, hasLayout]);

  // The "show my location" button, wherever a screen puts it, moves the map in view.
  useEffect(() => {
    if (!isFocused || !hasLayout) return;
    mapCommands.centerOn = (coordinate) => {
      const { x, y } = projectCoordinate(coordinate);
      const container = { width: containerWidth, height: containerHeight };
      const at = { minX: x, maxX: x, minY: y, maxY: y };
      const near = fitInView(at, container, insets, 0, LOCATE_SCALE);
      // Never zooms out from a closer look.
      const closer = scale.get() > near.scale;
      glideTo(closer ? revealed(at, { ...near, scale: scale.get() }, container, insets, Math.min(containerWidth, containerHeight) / 2) : near);
    };
    return () => {
      mapCommands.centerOn = undefined;
    };
  });

  // Every building and lot name that could be drawn; a route's ends always are. On the Parking tab
  // (lots colored) lot names outrank buildings.
  const lotsFirst = !!getLotColor;
  const startId = routeEnds?.start;
  const destinationId = routeEnds?.destination;
  const candidates = useMemo(
    () => labelCandidates(pois, lotsFirst, (id) => id === startId || id === destinationId),
    [pois, lotsFirst, startId, destinationId]
  );
  const shownLabels = useMemo(() => placeLabels(candidates, unitPx), [candidates, unitPx]);
  const layers: MapLayerProps = {
    pois,
    muted: mutedBuildings,
    getLotColor,
    isLotRestricted,
    endColor,
    unitPx,
    shownLabels,
    onPressPoi: poiPressHandler,
    onPressLot: lotPressHandler,
    onPressLand: landPressHandler,
  };

  // Above the labels, at each building's upper right, in the report marker's orange.
  const badgeMarks = badges?.poiIds.map((poiId) => {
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
  });

  return (
    <View
      ref={wheelRef}
      // The map's own color past its edge too, so zooming out doesn't show a frame around campus.
      style={[styles.container, { backgroundColor: MAP_COLOR ?? theme.backgroundElement }]}
      {...MAP_FRAME}
      onLayout={(event) => setLayout(event.nativeEvent.layout.width, event.nativeEvent.layout.height)}>
      {/* The detector wraps a static full-size view, with the moving map
          inside it, so gesture coordinates (focalX/Y) are container-space
          rather than the transformed map's local space. */}
      <GestureDetector gesture={composedGesture}>
        <View style={styles.gestureSurface} collapsable={false}>
          {/* The route is above the shapes, never hidden by a building, but below the names. */}
          <MapCanvas size={baseSize} animatedStyle={animatedStyle} layers={layers} badges={badges ? badgeMarks : undefined}>
            {crowdZones?.length || route || userLocation ? (
              <>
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
                {route ? <RouteOverlay
                    points={projectPath(route)}
                    sizes={{ line: ROUTE_SIZES_PX.line / unitPx, casing: ROUTE_SIZES_PX.casing / unitPx, marker: ROUTE_SIZES_PX.marker / unitPx }}
                    // Where you are has its own dot.
                    showStart={!!routeEnds?.start}
                  /> : null}
                {userLocation
                  ? (() => {
                      const { x, y } = projectCoordinate(userLocation.coordinate);
                      return <UserLocationMarker x={x} y={y} pinned={userLocation.pinned} unitPx={unitPx} />;
                    })()
                  : null}
              </>
            ) : null}
          </MapCanvas>
        </View>
      </GestureDetector>
      {/* A mouse has no pinch: zoom buttons at the lower right on a wide window (the panels are on the left). */}
      {wide ? (
        <View pointerEvents="box-none" style={styles.controls}>
          <LocateButton />
          <View style={[styles.zoom, overlaySurface(theme)]}>
            <ZoomButton label="Zoom in" icon="plus" onPress={() => zoomBy(ZOOM_STEP)} />
            <View style={[styles.zoomDivider, { backgroundColor: theme.border }]} />
            <ZoomButton label="Zoom out" icon="minus" onPress={() => zoomBy(1 / ZOOM_STEP)} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

function ZoomButton({ label, icon, onPress }: { label: string; icon: 'plus' | 'minus'; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable {...HOVER_FILL} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.zoomButton}>
      <Icon name={icon} color={theme.text} size={20} />
    </Pressable>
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
  controls: { position: 'absolute', right: OVERLAY_EDGE, bottom: OVERLAY_EDGE, gap: OVERLAY_EDGE },
  zoom: { borderRadius: 22, overflow: 'hidden' },
  zoomButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  zoomDivider: { height: StyleSheet.hairlineWidth, marginHorizontal: 10 },
});
