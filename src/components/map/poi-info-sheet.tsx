import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { FadeIn, FadeOut, SlideInDown, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { FloorPicker } from '@/components/map/floor-picker';
import { IndoorLoading } from '@/components/map/indoor-loading';
import { IndoorMapView } from '@/components/map/indoor-map-view';
import { MAP_OVERLAY_BOTTOM, overlaySurface } from '@/components/map/map-legend';
import { OVERLAY_EDGE } from '@/components/map/map-overlays';
import {
  REPORT_ENDPOINT,
  REPORT_KINDS,
  reportIssueUrl,
  roomAt,
  sendReport,
  type MapReport,
  type ReportKind,
} from '@/components/map/map-report';
import { useCategoryColors } from '@/components/map/poi-marker';
import { UnmappedFloorNotice } from '@/components/map/unmapped-floor-notice';
import { ThemedText } from '@/components/themed-text';
import { showAlert } from '@/components/ui/alert';
import { Button, IconButton } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { flickCloses, SNAP_BACK_SPRING, useDragVelocity } from '@/components/ui/drag-physics';
import { Icon } from '@/components/ui/icon';
import { Segmented } from '@/components/ui/segmented';
import { POI_CATEGORY_LABELS } from '@/constants/poi-categories';
import { Radius, Spacing } from '@/constants/theme';
import { buildingAliasNames } from '@/data/buildings';
import { useEscape } from '@/hooks/use-escape';
import { useTheme } from '@/hooks/use-theme';
import { PANEL_WIDTH, useWideLayout } from '@/hooks/use-wide-layout';
import { hasIndoorData, useCampusGraph } from '@/routing/campus-graph';
import { closedPartOf } from '@/routing/closures';
import { buildingFloors, floorLabel } from '@/routing/floors';
import { findRoomNode } from '@/routing/rooms';
import { showToast } from '@/state/feedback';
import type { Coordinate, PointOfInterest } from '@/types/map';

type PoiInfoSheetProps = {
  poi: PointOfInterest | null;
  onClose: () => void;
  /** The building, or one of its rooms picked in the inside view. */
  onSetDestination: (poi: PointOfInterest, room?: string) => void;
  /** The building's action, "Directions" by default (the Parking tab: "Park for this building"). */
  actionLabel?: string;
  /** No Inside view, for where only the building matters (parking doesn't depend on the room). */
  outdoorOnly?: boolean;
};

/**
 * A building's card, over the map and never hiding it: a sheet along the bottom of a phone, a panel under the
 * search on a wide window. Inside opens the floor plan in the same card, which grows to make room.
 * Close, Esc, a swipe down or a tap on the map puts it away.
 */
export function PoiInfoSheet({ poi, onClose, onSetDestination, actionLabel, outdoorOnly }: PoiInfoSheetProps) {
  // Keyed by building, so its floor and picked room start fresh for each one.
  return poi ? (
    <PoiInfo key={poi.id} poi={poi} onSetDestination={onSetDestination} onClose={onClose} actionLabel={actionLabel} outdoorOnly={outdoorOnly} />
  ) : null;
}

/** About how much of a phone's map the card covers before Inside is opened (CampusMapView's insets). */
export const POI_CARD_HEIGHT = 230;

function PoiInfo({
  poi,
  onSetDestination,
  onClose,
  actionLabel = 'Directions',
  outdoorOnly = false,
}: Pick<PoiInfoSheetProps, 'onSetDestination' | 'onClose' | 'actionLabel' | 'outdoorOnly'> & {
  poi: PointOfInterest;
}) {
  const wide = useWideLayout();
  const { top } = useSafeAreaInsets();
  const hasInside = !outdoorOnly && hasIndoorData(poi.id);
  const aliasNames = buildingAliasNames(poi.id);
  const closed = closedPartOf(poi.id)?.closure;
  const dragY = useSharedValue(0);
  const speed = useDragVelocity();
  const dragStyle = useAnimatedStyle(() => ({ transform: [{ translateY: dragY.get() }] }));
  // Loaded as the popup opens, so Inside is usually ready by the time it is tapped.
  const { graph, ready, building } = useCampusGraph(hasInside ? poi.id : undefined);
  const data = building(poi.id);
  const levels = data ? buildingFloors(data.nodes, data.plans, poi.id) : [];
  const [inside, setInside] = useState(false);
  const [chosenFloor, setFloor] = useState<string | null>(null);
  const floor = chosenFloor ?? (levels.includes('1') ? '1' : levels[0]);
  const [room, setRoom] = useState<string | null>(null);
  const routable = room ? findRoomNode(graph, poi.id, room) !== null : false;
  const theme = useTheme();
  const categoryColors = useCategoryColors();
  // Report a problem: what's wrong, where it is (a spot tapped on this floor) and an optional note.
  const [report, setReport] = useState<{ kind?: ReportKind; at?: Coordinate; note: string } | null>(null);
  useEscape(true, () => (report ? setReport(null) : inside ? setInside(false) : onClose()));
  // By its top, so the floor plan below can be panned. A panel on a wide window doesn't drag.
  const swipeDown = Gesture.Pan()
    .enabled(!wide)
    .activeOffsetY(10)
    .onStart(() => speed.start())
    .failOffsetX([-20, 20])
    .onUpdate((event) => {
      dragY.set(Math.max(0, event.translationY));
      speed.sample(event.translationY);
    })
    .onEnd((event) => {
      const velocity = speed.release();
      if (flickCloses(event.translationY, velocity, SWIPE_CLOSE_DISTANCE)) scheduleOnRN(onClose);
      else dragY.set(withSpring(0, { ...SNAP_BACK_SPRING, velocity }));
    });
  const markedRoom = report?.at ? roomAt(data?.plans[floor]?.rooms ?? [], report.at) : undefined;

  const startReport = () => {
    setReport({ note: '' });
    if (hasInside) setInside(true);
  };
  const [sending, setSending] = useState(false);
  const submitReport = async () => {
    if (!report?.kind) return;
    // Only these fields leave the app; nothing about the person reporting.
    const filed: MapReport = {
      kind: report.kind,
      building: { id: poi.id, name: poi.name, ...(poi.abbreviation && { abbreviation: poi.abbreviation }) },
      ...(inside && { floor }),
      ...(markedRoom && { room: markedRoom }),
      ...(inside && report.at && { at: report.at }),
      note: report.note,
    };
    if (!REPORT_ENDPOINT) {
      void WebBrowser.openBrowserAsync(reportIssueUrl(filed));
      setReport(null);
      return;
    }
    setSending(true);
    const sent = await sendReport(filed);
    setSending(false);
    if (sent) {
      setReport(null);
      showToast('Report sent. Thanks! The Mavigator team will take a look.');
    } else {
      showAlert("Couldn't send the report", 'Check your connection and try again in a minute.');
    }
  };

  const goToRoom = inside && room && routable ? room : null;
  // While reporting on a phone, the plan keeps most of the card and the form scrolls under it.
  const form = report ? (
    <>
      <ThemedText type="small" themeColor="textSecondary">
        {hasInside ? 'Pick what is wrong, tap the spot on the floor plan, and add a note if you like.' : 'Pick what is wrong and add a note if you like.'}
      </ThemedText>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.kindsRow} contentContainerStyle={styles.kinds}>
        {REPORT_KINDS.map((kind) => (
          <Chip key={kind.id} label={kind.label} selected={report.kind === kind.id} onPress={() => setReport({ ...report, kind: kind.id })} />
        ))}
      </ScrollView>
      {inside ? (
        <ThemedText type="small" themeColor="textSecondary">
          {report.at
            ? `Marked on ${floorLabel(floor)}${markedRoom ? `, in Room ${markedRoom}` : ''}. Tap again to move it.`
            : 'Tap the floor plan where it is. Pick the floor first.'}
        </ThemedText>
      ) : null}
      <TextInput
        style={[styles.note, { color: theme.text, backgroundColor: theme.backgroundElement }]}
        multiline
        placeholder="What's wrong? (optional)"
        placeholderTextColor={theme.textSecondary}
        value={report.note}
        onChangeText={(note) => setReport({ ...report, note })}
        autoComplete="off"
        accessibilityLabel="Report details"
      />
      <View style={styles.actions}>
        <Button kind="secondary" label="Cancel" onPress={() => setReport(null)} style={styles.action} />
        <Button
          label={REPORT_ENDPOINT ? (sending ? 'Sending…' : 'Send report') : 'Open on GitHub'}
          disabled={!report.kind || sending}
          onPress={() => void submitReport()}
          style={styles.action}
        />
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        {REPORT_ENDPOINT
          ? 'Goes privately to the Mavigator team. Only the building, the spot and your note are sent.'
          : 'Opens a new GitHub issue for the Mavigator team to review. Submitting it needs a GitHub account.'}
      </ThemedText>
    </>
  ) : null;

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.place,
        wide
          ? [styles.placeWide, { top: top + OVERLAY_EDGE * 2 + 48 }, inside && styles.placeInside]
          : // The status bar and a strip of the map stay in view above the tallest it gets.
            { top: top + OVERLAY_EDGE },
      ]}>
      <Animated.View entering={wide ? FADE_IN : SLIDE_IN} exiting={FADE_OUT} style={styles.mover}>
        <Animated.View style={[styles.mover, dragStyle]}>
          <View
            role="region"
            accessibilityLabel={poi.name}
            style={[styles.card, wide ? styles.cardWide : styles.cardPhone, overlaySurface(theme), inside && styles.fill]}>
            <GestureDetector gesture={swipeDown}>
              <View style={styles.head}>
                {wide ? null : <View style={[styles.handle, { backgroundColor: theme.textSecondary }]} />}
                <View style={styles.titleRow}>
                  <View style={styles.titles}>
                    <ThemedText type="heading" accessibilityRole="header" numberOfLines={2}>
                      {report ? 'Report a problem' : poi.name}
                    </ThemedText>
                    <View style={styles.categoryRow}>
                      {report ? null : <Icon name={poi.category} color={categoryColors[poi.category]} size={16} />}
                      <ThemedText type="small" themeColor="textSecondary" numberOfLines={1} style={styles.category}>
                        {report ? poi.name : `${POI_CATEGORY_LABELS[poi.category]}${poi.abbreviation ? ` · ${poi.abbreviation}` : ''}`}
                      </ThemedText>
                    </View>
                  </View>
                  {report ? null : <IconButton icon="flag" label="Report a problem" size={32} kind="filled" onPress={startReport} />}
                  <IconButton icon="close" label="Close" size={32} kind="filled" onPress={onClose} />
                </View>
              </View>
            </GestureDetector>

            {inside ? (
              <Animated.View entering={FADE_IN} style={styles.plan}>
                {ready ? (
                  <>
                    <IndoorMapView
                      building={poi}
                      level={floor}
                      highlightRooms={
                        report ? (markedRoom ? { destination: markedRoom } : undefined) : room ? { destination: room } : undefined
                      }
                      onPressRoom={report ? undefined : setRoom}
                      onPressPoint={report ? (at) => setReport({ ...report, at }) : undefined}
                      marker={report?.at}
                      insets={PLAN_INSETS}
                    />
                    <FloorPicker
                      levels={levels}
                      selected={floor}
                      onSelect={(level) => {
                        setFloor(level);
                        setRoom(null);
                        if (report) setReport({ ...report, at: undefined });
                      }}
                      style={styles.floorPicker}
                    />
                    <UnmappedFloorNotice plan={data?.plans[floor]} level={floor} style={styles.notice} />
                  </>
                ) : (
                  <IndoorLoading poi={poi} />
                )}
              </Animated.View>
            ) : null}

            {report ? (
              <ScrollView keyboardShouldPersistTaps="handled" style={styles.formScroll} contentContainerStyle={styles.body}>
                {form}
              </ScrollView>
            ) : (
              <View style={styles.body}>
                {inside ? (
                  // Always a line here, so picking a room doesn't resize the plan above it.
                  <ThemedText type="small" themeColor="textSecondary">
                    {room ? `Room ${room} · ${floorLabel(floor)}${routable ? '' : ' · no directions to it yet'}` : 'Tap a room to go there.'}
                  </ThemedText>
                ) : aliasNames.length ? (
                  <ThemedText type="small" themeColor="textSecondary">
                    Also called {aliasNames.join(', ')}
                  </ThemedText>
                ) : null}
                {!inside && poi.description ? <ThemedText type="small">{poi.description}</ThemedText> : null}
                {!inside && closed ? (
                  <ThemedText type="small">
                    {closed.name}: closed. {closed.why}
                  </ThemedText>
                ) : null}
                <View style={styles.actions}>
                  {hasInside ? (
                    <Segmented
                      label="View"
                      options={VIEWS}
                      value={inside ? 'inside' : 'outside'}
                      onChange={(view) => setInside(view === 'inside')}
                      style={styles.views}
                    />
                  ) : null}
                  <Button
                    label={goToRoom ? `Go to ${goToRoom}` : actionLabel}
                    accessibilityLabel={goToRoom ? `Directions to Room ${goToRoom}` : `${actionLabel}: ${poi.name}`}
                    onPress={() => (goToRoom ? onSetDestination(poi, goToRoom) : onSetDestination(poi))}
                    style={styles.action}
                  />
                </View>
              </View>
            )}
          </View>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const VIEWS = [
  { value: 'outside', label: 'Outside' },
  { value: 'inside', label: 'Inside' },
] as const;

/** The floor picker, down the plan's right side. */
const PLAN_INSETS = { top: 0, left: 0, right: 48, bottom: 0 };
const SLIDE_IN = SlideInDown.springify().damping(22).stiffness(220);
const FADE_IN = FadeIn.duration(180);
const FADE_OUT = FadeOut.duration(140);
// A swipe down this far, or this fast (px/s), closes the card.
const SWIPE_CLOSE_DISTANCE = 80;

const styles = StyleSheet.create({
  place: { position: 'absolute', left: 0, right: 0, bottom: MAP_OVERLAY_BOTTOM, zIndex: 3, justifyContent: 'flex-end' },
  placeWide: { left: OVERLAY_EDGE, right: undefined, bottom: OVERLAY_EDGE, width: PANEL_WIDTH, zIndex: 1, justifyContent: 'flex-start' },
  // A floor plan is worth more of a big screen.
  placeInside: { width: 'min(600px, 50%)' as unknown as number },
  mover: { flexShrink: 1, maxHeight: '100%' },
  card: { flexShrink: 1, overflow: 'hidden' },
  cardPhone: { borderTopLeftRadius: Radius.panel, borderTopRightRadius: Radius.panel },
  cardWide: { borderRadius: Radius.panel },
  fill: { height: 2000, maxHeight: '100%' },
  head: { paddingHorizontal: Spacing.three, paddingTop: Spacing.two, paddingBottom: Spacing.one },
  handle: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, opacity: 0.35, marginBottom: Spacing.two },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.two + 2, paddingTop: Spacing.one },
  titles: { flex: 1, gap: Spacing.half },
  categoryRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  category: { flexShrink: 1 },
  plan: { flex: 1, minHeight: 0, justifyContent: 'center', marginTop: Spacing.two },
  floorPicker: { top: Spacing.two, right: Spacing.two },
  // Top left, clear of the floor picker.
  notice: { top: Spacing.two, left: Spacing.two, right: 64 },
  body: { paddingHorizontal: Spacing.three, paddingTop: Spacing.two, paddingBottom: Spacing.three, gap: Spacing.two + 2 },
  formScroll: { flexGrow: 0, flexShrink: 0, maxHeight: '50%' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two + 2, marginTop: Spacing.one },
  views: { flexGrow: 1, flexBasis: 0 },
  action: { flexGrow: 1, flexBasis: 0, paddingHorizontal: Spacing.three },
  kindsRow: { flexGrow: 0 },
  kinds: { gap: Spacing.two },
  note: { borderRadius: Radius.control, padding: Spacing.two + 4, fontSize: 16, minHeight: 48, textAlignVertical: 'top' },
});
