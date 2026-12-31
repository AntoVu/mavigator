import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FloorPicker } from '@/components/map/floor-picker';
import { IndoorLoading } from '@/components/map/indoor-loading';
import { IndoorMapView } from '@/components/map/indoor-map-view';
import { MapDrawer, MapOverlay, OVERLAY_EDGE, OverlayChip, WIDE_MAP_INSETS } from '@/components/map/map-overlays';
import { UnmappedFloorNotice } from '@/components/map/unmapped-floor-notice';
import { DirectionList } from '@/components/routing/route-directions';
import { Icon } from '@/components/ui/icon';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing, TOUCH_TARGET } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useWideLayout } from '@/hooks/use-wide-layout';
import { buildingLabel } from '@/data/buildings';
import { useHasHydrated } from '@/hooks/use-has-hydrated';
import { usePlaceRoute, type RouteTarget } from '@/hooks/use-place-route';
import { amenityById } from '@/routing/amenities';
import { routeDirections, type DirectionStep } from '@/routing/directions';
import { etaMinutes } from '@/routing/eta';
import { buildingFloors, floorLabel, routeOnFloor, unmappedFloorOf } from '@/routing/floors';
import { formatDistance, formatDuration } from '@/routing/format';
import { useDistanceUnit } from '@/state/distance-unit';
import { entranceSide } from '@/routing/legs';

type IndoorRouteScreenProps = {
  /** Where to; null when the class or place it came from no longer exists. */
  target: RouteTarget | null;
  /** Where Back goes when there is nothing to pop (a deep link). */
  backHref: Href;
};

/**
 * The indoor leg of a walk: from the door (or a room, when the walk starts inside) to the room,
 * one floor at a time, always walking. Shared like RouteScreen. No GPS here: indoors it cannot
 * tell which floor you are on, so the floor is whatever is picked, or the step tapped. Laid out
 * like the outdoor screen: the building fills the screen, chips on top, the steps in a drawer.
 */
export function IndoorRouteScreen({ target: wanted, backHref }: IndoorRouteScreenProps) {
  // The build pre-renders this page with no URL params: show nothing until hydrated (#418).
  const hasHydrated = useHasHydrated();
  const target = hasHydrated ? wanted : null;
  const router = useRouter();
  const { top } = useSafeAreaInsets();
  const { start, destination, room, legs, staffOnly, loading, graph, building } = usePlaceRoute(target);
  const [chosenFloor, setChosenFloor] = useState<string | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const unit = useDistanceUnit();
  const indoor = legs?.indoor;
  // Back within this tab's stack; opened from elsewhere (or a deep link), to backHref.
  const goBack = () => (router.canDismiss() ? router.dismiss() : router.replace(backHref));
  const theme = useTheme();
  const wide = useWideLayout();

  const backChip = (
    <OverlayChip onPress={goBack} accessibilityLabel="Back" style={styles.backChip}>
      <Icon name="back" color={theme.text} size={22} />
    </OverlayChip>
  );

  if (!target || !destination || !room || !indoor) {
    const wantedRoom = target && 'room' in target ? (target.room ?? '') : '';
    const lookingFor = target && 'amenity' in target ? amenityById(target.amenity)!.label : undefined;
    const unmappedFloor = destination && unmappedFloorOf(building(destination.id)?.plans, wantedRoom);
    if (loading && destination) {
      return (
        <ThemedView style={[styles.container, { paddingTop: top + OVERLAY_EDGE }]}>
          <View style={styles.missing}>{backChip}</View>
          <View style={styles.loading}>
            <IndoorLoading poi={destination} height={320} />
          </View>
        </ThemedView>
      );
    }
    return (
      <ThemedView style={[styles.container, { paddingTop: top + OVERLAY_EDGE }]}>
        <View style={styles.missing}>
          {backChip}
          <ThemedText type="small">
            {!hasHydrated
              ? 'Loading the indoor map…'
              : lookingFor && !loading && !destination
              ? `No ${lookingFor.toLowerCase()} on the indoor maps can be reached from here.`
              : !target || !destination
              ? loading ? 'Loading the indoor map…' : 'That place is not on the map.'
              : loading
                ? 'Loading the indoor map…'
                : !room
                ? unmappedFloor
                  ? `${floorLabel(unmappedFloor)} isn't mapped yet, so Room ${wantedRoom} can't be shown.`
                  : `Room ${wantedRoom} is not on the indoor map yet.`
                : staffOnly
                  ? `Room ${wantedRoom} is in a staff-only area, so there's no public way in.`
                  : 'Pick a starting point on the route screen first.'}
          </ThemedText>
        </View>
      </ThemedView>
    );
  }

  // A room's number, or for an amenity in a hallway, what it is ("Water fountain").
  const endName = room.room ?? ('amenity' in target ? amenityById(target.amenity)!.label : '');

  // Floors with hallways, plus floors listed with nothing traced (one marked not mapped).
  const plans = building(destination.id)?.plans ?? {};
  const levels = buildingFloors(building(destination.id)?.nodes ?? [], plans, destination.id);
  const startFloor = indoor.pathNodes.find((node) => node?.level)?.level ?? levels[0];
  const floor = chosenFloor && levels.includes(chosenFloor) ? chosenFloor : startFloor;
  const side = legs.entrance ? entranceSide(legs.entrance.coordinate, destination.coordinate) : null;
  const startRoom = start?.nodeId ? graph.nodeById.get(start.nodeId)?.room : undefined;

  const steps: DirectionStep[] = [
    ...(side ? [{ text: `Enter at the ${side} entrance`, distanceMeters: 0, level: startFloor }] : []),
    ...routeDirections(indoor.path, {
      pathNodes: indoor.pathNodes,
      destinationName: `${destination.name} ${endName}`,
    }),
  ];

  return (
    <ThemedView style={styles.container}>
      <IndoorMapView
        building={destination}
        level={floor}
        route={{
          path: indoor.path,
          onFloor: routeOnFloor(indoor.path, indoor.pathNodes, destination.id, floor),
          startLevel: startFloor,
          endLevel: room.level,
        }}
        highlightRooms={{ destination: room.room, start: startRoom }}
        insets={wide ? { ...WIDE_MAP_INSETS, right: 64 } : { top: top + 60, left: 0, right: 52, bottom: 120 }}
      />

      <FloorPicker
        levels={levels}
        selected={floor}
        onSelect={setChosenFloor}
        style={{ top: top + OVERLAY_EDGE, right: OVERLAY_EDGE }}
      />
      <MapOverlay>
        <View pointerEvents="box-none" style={styles.topRow}>
          {backChip}
          <OverlayChip>
            <ThemedText type="label" numberOfLines={1}>
              {buildingLabel(destination.id)} {endName} · {floorLabel(floor)}
            </ThemedText>
          </OverlayChip>
        </View>
        <UnmappedFloorNotice plan={plans[floor]} level={floor} style={styles.notice} />

        <MapDrawer
          open={isDrawerOpen}
          onToggle={() => setIsDrawerOpen((open) => !open)}
          label="indoor directions"
          header={
            <>
              <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                {destination.name} {endName}
              </ThemedText>
              <ThemedText style={styles.minutes}>{formatDuration(etaMinutes(indoor.meters))}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                {formatDistance(indoor.meters, unit)} {side ? `from the ${side} entrance` : `from ${start?.label ?? 'inside the building'}`}
              </ThemedText>
            </>
          }>
          <DirectionList
            steps={steps}
            onPressStep={(step) => step.level && setChosenFloor(step.level)}
            canPressStep={(step) => !!step.level && step.level !== floor}
          />
        </MapDrawer>
      </MapOverlay>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  missing: { paddingHorizontal: OVERLAY_EDGE, gap: Spacing.three, alignItems: 'flex-start' },
  loading: { flex: 1, justifyContent: 'center', paddingBottom: Spacing.six },
  // Leaves room on the right for the floor picker.
  topRow: { alignSelf: 'stretch', marginRight: 48, flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  notice: { position: 'relative', marginRight: 48 },
  backChip: { width: TOUCH_TARGET, height: TOUCH_TARGET, flexShrink: 0, paddingHorizontal: 0, alignItems: 'center', justifyContent: 'center' },
  minutes: { fontSize: 28, lineHeight: 34, fontWeight: 700, letterSpacing: -0.5 },
});
