import { useIsFocused, useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CampusMapView } from '@/components/map/campus-map-view';
import { LocateButton } from '@/components/map/locate-button';
import { MapDrawer, MapOverlay, OverlayChip, WIDE_MAP_INSETS } from '@/components/map/map-overlays';
import { DirectionList } from '@/components/routing/route-directions';
import { StartPointSheet } from '@/components/routing/start-point-sheet';
import { Tip } from '@/components/onboarding/tip';
import { Icon } from '@/components/ui/icon';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { dateToTime, displayTime } from '@/components/settings/time-format';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Segmented } from '@/components/ui/segmented';
import { ROUTE_COLORS } from '@/constants/routing';
import { withOpacity } from '@/constants/schedule';
import { Radius, Spacing, TOUCH_TARGET } from '@/constants/theme';
import { CAMPUS_POIS } from '@/data/campus-pois';
import { useHasHydrated } from '@/hooks/use-has-hydrated';
import { usePlaceRoute, type RouteTarget } from '@/hooks/use-place-route';
import { useTheme } from '@/hooks/use-theme';
import { useWideLayout } from '@/hooks/use-wide-layout';
import { useSchedule } from '@/context/schedule-context';
import { useTimeFormat } from '@/state/time-format';
import { amenityById, amenityPlace } from '@/routing/amenities';
import { hasIndoorData } from '@/routing/campus-graph';
import type { TravelMode } from '@/routing/eta';
import type { StartPoint } from '@/routing/start-point';
import { floorLabel, unmappedFloorOf } from '@/routing/floors';
import { crowdNote } from '@/routing/foot-traffic';
import { formatDistance, formatDuration } from '@/routing/format';
import { insideRing } from '@/routing/geo';
import { legTimes, type RouteLegs } from '@/routing/legs';
import { avoidCrowdsStore, useAvoidCrowds } from '@/state/avoid-crowds';
import { useDistanceUnit, type DistanceUnit } from '@/state/distance-unit';
import { dropPin } from '@/state/start-point';
import { useLocationPermission, useUserLocation } from '@/state/user-location';

/** How long to wait for a first GPS fix before asking where to start, and a beat to see the screen when it's off. */
const FINDING_MS = 6000;
const ASK_DELAY_MS = 400;

type RouteScreenProps = {
  /** Where to; null when the class or place it came from no longer exists. */
  target: RouteTarget | null;
  /** The drawer's first line: the class (course, room, time) or the place. */
  title: string;
  /** The indoor screen for the same target, in this tab's stack. */
  indoorHref: Href;
  /** Where Back goes when there is nothing to pop (a deep link). */
  backHref: Href;
};

/**
 * The outdoor leg of a walk: from the start point to the building's door, walking or biking.
 * Shared by every tab that routes somewhere (a class from the Schedule, a building or room from
 * the Map); the route files only say where to. Laid out like the Map and Parking tabs: the map
 * fills the screen, status bar included, with chips along the top and a drawer at the bottom.
 * Inside the building is the indoor screen ("Go inside").
 */
export function RouteScreen({ target: wanted, title, indoorHref, backHref }: RouteScreenProps) {
  // The build pre-renders this page with no URL params: show nothing until hydrated (#418).
  const hasHydrated = useHasHydrated();
  const target = hasHydrated ? wanted : null;
  const router = useRouter();
  const theme = useTheme();
  const { top } = useSafeAreaInsets();
  const wide = useWideLayout();
  const { currentTime } = useSchedule();
  const timeFormat = useTimeFormat();
  const userLocation = useUserLocation();
  const { startPoint, start, destination, room, route, legs, directions, staffOnly, closure, crowds, loading, missing, building } =
    usePlaceRoute(target);
  const avoidCrowds = useAvoidCrowds();
  const [isStartSheetVisible, setIsStartSheetVisible] = useState(false);
  // Nothing to start from (GPS off or off campus, nothing picked): open the picker, once, so Go always
  // leads to a route instead of a line of small print. GPS gets a moment to answer first.
  const permission = useLocationPermission();
  const needsStart = !!target && !startPoint;
  const isFinding = needsStart && (permission === 'unknown' || permission === 'granted') && !userLocation;
  const [hasAsked, setHasAsked] = useState(false);
  useEffect(() => {
    if (!needsStart || hasAsked) return;
    const ask = setTimeout(
      () => {
        setIsStartSheetVisible(true);
        setHasAsked(true);
      },
      isFinding ? FINDING_MS : ASK_DELAY_MS
    );
    return () => clearTimeout(ask);
  }, [needsStart, isFinding, hasAsked]);
  const [mode, setMode] = useState<TravelMode>('walking');
  const unit = useDistanceUnit();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  // UC-02: a walk through a busy area asks whether to go around; "Keep" hides the question.
  const [keepRoute, setKeepRoute] = useState(false);
  const askGoAround = !avoidCrowds && !keepRoute && crowds.through.length > 0;
  // UC-05: GPS (or a dropped pin) inside the building offers the indoor screen. Offered, not
  // automatic: a fix drifting past a wall shouldn't move the user to another screen.
  const isInside =
    !!userLocation && !!destination?.footprints.some((ring) => insideRing(ring, userLocation.coordinate));

  // Starting inside the building leaves nothing to walk outdoors: go straight to the inside.
  // Only while this screen is showing: the start point can change from another tab.
  const isFocused = useIsFocused();
  const startsInside = !!legs && !legs.outdoor && !!legs.indoor;
  useEffect(() => {
    if (isFocused && startsInside) router.replace(indoorHref);
  }, [isFocused, startsInside, indoorHref, router]);

  // Back within this tab's stack; opened from elsewhere (or a deep link), to backHref.
  const goBack = () => (router.canDismiss() ? router.dismiss() : router.replace(backHref));
  const wantedRoom = target && 'room' in target ? target.room : undefined;
  const amenity = target && 'amenity' in target ? target.amenity : undefined;
  const missingRoom = !!destination && !!wantedRoom && !!route && !room && hasIndoorData(destination.id);
  const unmappedFloor = missingRoom && unmappedFloorOf(building(destination.id)?.plans, wantedRoom);

  const summary = summaryFor({
    startPoint,
    isFinding,
    start,
    destination,
    route,
    legs,
    mode,
    unit,
    loading,
    staffRoom: staffOnly ? wantedRoom : undefined,
    lookingFor: amenity && amenityById(amenity)!.label,
  });
  const arrival = summary.minutes ? displayTime(dateToTime(new Date(currentTime.getTime() + summary.minutes * 60_000)), timeFormat) : null;
  const walks = !!legs?.outdoor;

  return (
    <ThemedView style={styles.container}>
      <CampusMapView
        pois={CAMPUS_POIS}
        mutedBuildings
        route={legs?.outdoor?.path}
        routeEnds={legs?.outdoor ? { start: start?.placeId, destination: destination?.id } : undefined}
        crowdZones={crowds.busy}
        insets={wide ? WIDE_MAP_INSETS : { top: top + 60, left: 0, bottom: DRAWER_HEIGHT }}
        // Long-press drops a pin and starts the route there, as on the Map tab.
        onLongPressCoordinate={dropPin}
        userLocation={
          userLocation ? { coordinate: userLocation.coordinate, pinned: userLocation.source === 'pinned' } : undefined
        }
      />

      <MapOverlay>
        <View pointerEvents="box-none" style={styles.topRow}>
          <OverlayChip onPress={goBack} accessibilityLabel="Back" style={styles.backChip}>
            <Icon name="back" color={theme.text} size={22} />
          </OverlayChip>
          {target ? (
            <OverlayChip
              onPress={() => setIsStartSheetVisible(true)}
              accessibilityLabel={start ? `Starting from ${start.label}. Tap to change it.` : 'Choose a starting point'}
              style={wide && styles.startWide}>
              <View style={styles.chipRow}>
                <ThemedText type="label" numberOfLines={1} style={styles.chipText}>
                  {start ? (
                    <>
                      <ThemedText themeColor="textSecondary">From </ThemedText>
                      {start.label}
                    </>
                  ) : (
                    'Choose a start'
                  )}
                </ThemedText>
                <Icon name="chevronUpDown" color={theme.textSecondary} size={16} />
              </View>
            </OverlayChip>
          ) : null}
        </View>
        {target ? (
          <Tip id="route-start" text="Tap “From” to start somewhere else: your location, home, a building, a lot or a dropped pin." />
        ) : null}

        <MapDrawer
          open={isDrawerOpen}
          onToggle={() => setIsDrawerOpen((open) => !open)}
          label="directions"
          above={wide ? undefined : <><View /><LocateButton /></>}
          header={
            <>
              <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                {!hasHydrated ? '' : amenity ? amenityPlace(amenity, destination, room?.room) : title}
              </ThemedText>
              {target ? (
                summary.minutes ? (
                  <>
                    {/* The answer first, and biggest: how long, and when that gets you there. */}
                    <View style={styles.eta}>
                      <ThemedText style={styles.minutes}>{formatDuration(summary.minutes)}</ThemedText>
                      <ThemedText themeColor="textSecondary" numberOfLines={1} style={styles.arrival}>
                        arrive {arrival}
                      </ThemedText>
                    </View>
                    <ThemedText type="small" themeColor="textSecondary">
                      {summary.text}
                    </ThemedText>
                  </>
                ) : (
                  <ThemedText type="label">{summary.text}</ThemedText>
                )
              ) : null}
            </>
          }
          footer={
            <>
              {askGoAround ? (
                <View style={[styles.ask, { backgroundColor: withOpacity(ROUTE_COLORS.crowd, 0.14) }]}>
                  <ThemedText type="small">{crowdNote(false, crowds, mode)}</ThemedText>
                  <View style={styles.askChoices}>
                    <Chip label="Go around" selected onPress={() => avoidCrowdsStore.set(true)} />
                    <Chip label="Keep this route" onPress={() => setKeepRoute(true)} />
                  </View>
                </View>
              ) : null}
              {walks || (legs?.indoor && room) ? (
                <View style={styles.actions}>
                  {walks ? <Segmented label="Travel by" options={MODES} value={mode} onChange={setMode} style={styles.action} /> : null}
                  {legs?.indoor && room ? (
                    <Button
                      label={isInside ? "You're here: go inside" : 'Go inside'}
                      accessibilityLabel={`Go inside: ${room.room ? `Room ${room.room}` : amenity ? amenityById(amenity)!.label : destination?.name}`}
                      trailingIcon="chevronRight"
                      color={isInside ? INSIDE_NOW : undefined}
                      onPress={() => router.push(indoorHref)}
                      style={styles.action}
                    />
                  ) : null}
                </View>
              ) : null}
              {missingRoom ? (
                <ThemedText type="small" themeColor="textSecondary" style={styles.missingRoom}>
                  {closure
                    ? `Room ${wantedRoom} can't be reached: that part of the building is closed for construction. This goes to the open part.`
                    : missing
                      ? "The indoor map couldn't be downloaded, so this ends at the building. Check your connection and open this again."
                      : unmappedFloor
                        ? `${floorLabel(unmappedFloor)} isn't mapped yet, so the route to Room ${wantedRoom} ends at the building.`
                        : `Room ${wantedRoom} is not on the indoor map yet, so this ends at the building.`}
                </ThemedText>
              ) : null}
            </>
          }>
          {walks ? (
            <>
              <DirectionList steps={directions} />
              <View style={styles.crowdRow}>
                <Chip
                  label="Avoid crowds"
                  selected={avoidCrowds}
                  accessibilityLabel={avoidCrowds ? 'Avoid crowds is on. Tap to turn it off.' : 'Avoid crowds is off. Tap to turn it on.'}
                  onPress={() => avoidCrowdsStore.set(!avoidCrowds)}
                />
                <ThemedText type="small" themeColor="textSecondary" style={styles.crowdNote}>
                  {crowdNote(avoidCrowds, crowds, mode)}
                </ThemedText>
              </View>
            </>
          ) : null}
        </MapDrawer>
      </MapOverlay>

      <StartPointSheet visible={isStartSheetVisible} onClose={() => setIsStartSheetVisible(false)} />
    </ThemedView>
  );
}

const MODES = [
  { value: 'walking', label: 'Walk', icon: 'walk' },
  { value: 'biking', label: 'Bike', icon: 'bike' },
] as const;
/** About what the closed drawer covers of a phone's map. */
const DRAWER_HEIGHT = 190;
/** You're there: green like the route's start, dark enough for white text (5:1). */
const INSIDE_NOW = '#15803D';

/** How long the trip takes and what it is made of, or exactly what is stopping us working it out (no `minutes`). */
function summaryFor({
  startPoint,
  isFinding,
  start,
  destination,
  route,
  legs,
  mode,
  unit,
  loading,
  staffRoom,
  lookingFor,
}: {
  startPoint: StartPoint | null;
  /** Nothing picked, and GPS hasn't answered yet. */
  isFinding: boolean;
  start: { label: string } | null;
  destination: unknown;
  route: unknown;
  legs: RouteLegs | null;
  mode: TravelMode;
  unit: DistanceUnit;
  /** The building's indoor map is still downloading. */
  loading: boolean;
  /** Set when the route is to the nearest amenity: its name ("Vending machine"). */
  lookingFor?: string;
  /** Set when the room is reachable only through a staff-only hallway. */
  staffRoom?: string;
}): { minutes?: number; text: string } {
  const only = (text: string) => ({ text });
  if (!destination && !lookingFor) return only('That building is not on the map.');
  if (isFinding) return only('Finding your location…');
  if (!startPoint) return only('Pick a starting point to see the walk there.');
  if (loading) return only('Loading the indoor map…');
  if (!start) return only('That starting point is unavailable right now. Pick another.');
  if (!destination) return only(`No ${lookingFor!.toLowerCase()} on the indoor maps can be reached from here.`);
  if (staffRoom) return only(`Room ${staffRoom} is in a staff-only area, so there's no public way in.`);
  if (!route || !legs) {
    return only(
      startPoint.kind === 'currentLocation'
        ? "You're too far from campus to walk there. Pick another starting point."
        : 'No walking route found between those two places.'
    );
  }

  // Biking only covers the way to the door; inside is always walking pace.
  const times = legTimes(legs, mode);
  const distance = formatDistance((legs.outdoor?.meters ?? 0) + (legs.indoor?.meters ?? 0), unit);
  if (!legs.indoor) return { minutes: times.outdoorMinutes, text: distance };
  return {
    minutes: times.totalMinutes,
    text: `${distance} · ${formatDuration(times.indoorMinutes)} of it inside`,
  };
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topRow: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  backChip: { width: TOUCH_TARGET, height: TOUCH_TARGET, flexShrink: 0, paddingHorizontal: 0, alignItems: 'center', justifyContent: 'center' },
  startWide: { flex: 1 },
  chipRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.two },
  chipText: { flexShrink: 1 },
  eta: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.two },
  minutes: { fontSize: 28, lineHeight: 34, fontWeight: 700, letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  arrival: { flexShrink: 1, fontVariant: ['tabular-nums'] },
  crowdRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two + 2, marginTop: Spacing.one },
  crowdNote: { flex: 1 },
  ask: { gap: Spacing.two, marginTop: Spacing.three - 4, padding: Spacing.three - 4, borderRadius: Radius.control },
  askChoices: { flexDirection: 'row', gap: Spacing.two },
  actions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two + 2, marginTop: Spacing.three - 4 },
  action: { flexGrow: 1, flexBasis: 0, paddingHorizontal: Spacing.two },
  missingRoom: { marginTop: Spacing.two + 2 },
});
