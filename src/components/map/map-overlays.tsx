import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { MAP_OVERLAY_BOTTOM, overlaySurface } from '@/components/map/map-legend';
import { now, PANEL_SPRING, projectedDistance, rubberband, SNAP_BACK_SPRING, useDragVelocity } from '@/components/ui/drag-physics';
import { Icon } from '@/components/ui/icon';
import { Radius, Spacing, TOUCH_TARGET } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { PANEL_WIDTH, useWideLayout } from '@/hooks/use-wide-layout';
import { EASE_CHANGE, GRAB_HANDLE, HOVER_FILL, HOVER_GRAB } from '@/components/ui/ripple';

/** How far floating controls sit from the screen's edges (and below the status bar). */
export const OVERLAY_EDGE = 12;

/** A pill that floats over a full-screen map (the Parking pass chip, a route screen's back button). */
export function OverlayChip({
  onPress,
  accessibilityLabel,
  style,
  children,
}: {
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const theme = useTheme();
  return (
    <Pressable
      {...HOVER_FILL}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={accessibilityLabel}
      disabled={!onPress}
      onPress={onPress}
      style={[styles.chip, overlaySurface(theme), style]}>
      {children}
    </Pressable>
  );
}

/**
 * Everything that floats over a map: chips along the top, then the drawer. On a wide window it is a column at the
 * left, as wide as the search, with the map clear beside it.
 */
export function MapOverlay({ children }: { children: ReactNode }) {
  const wide = useWideLayout();
  const { top } = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={[styles.overlay, wide && styles.overlayWide, { paddingTop: top + OVERLAY_EDGE }]}>
      {children}
    </View>
  );
}

/** What a panel at the left covers on a wide window. */
export const WIDE_MAP_INSETS = { top: 0, left: PANEL_WIDTH + OVERLAY_EDGE * 2, bottom: 0 };

/**
 * The sheet along the bottom of a full-screen map: a handle and a short summary while closed,
 * more below it when open. Tapping the summary, or dragging it up or down, opens and closes it. On a wide window
 * it is a panel under the chips instead, always open: there is room for all of it beside the map.
 */
type MapDrawerProps = {
  open: boolean;
  onToggle: () => void;
  /** What the summary is, for screen readers: "parking details", "directions". */
  label: string;
  /** The summary, shown open or closed. */
  header: ReactNode;
  /** Always shown under the summary, outside the toggle (e.g. a button). */
  footer?: ReactNode;
  /** Floats just above the drawer's top edge and moves with it (e.g. a legend chip). */
  above?: ReactNode;
  /** Shown only while open. */
  children?: ReactNode;
};

export function MapDrawer(props: MapDrawerProps) {
  return useWideLayout() ? <MapPanel {...props} /> : <Drawer {...props} />;
}

function MapPanel({ header, footer, above, children }: MapDrawerProps) {
  const theme = useTheme();
  return (
    <>
      <Animated.View entering={FadeIn.duration(180)} style={[styles.panel, overlaySurface(theme)]}>
        <View style={styles.panelHead}>
          <View style={styles.header}>{header}</View>
          {footer}
        </View>
        {children ? (
          <ScrollView style={[styles.panelScroll, { borderTopColor: theme.border }]} contentContainerStyle={styles.panelBody}>
            {children}
          </ScrollView>
        ) : null}
      </Animated.View>
      {above ? <View pointerEvents="box-none" style={styles.panelBelow}>{above}</View> : null}
    </>
  );
}

function Drawer({
  open,
  onToggle,
  label,
  header,
  footer,
  above,
  children,
}: MapDrawerProps) {
  const theme = useTheme();
  // The drag follows the finger down while open and resists anywhere it can't go; on release, where
  // the flick would land decides, and the height spring takes over from there.
  const dragY = useSharedValue(0);
  // The content's measured height; the drawer springs its own height to it (-1 until measured).
  const height = useSharedValue(-1);
  const speed = useDragVelocity();
  const dragStyle = useAnimatedStyle(() => ({ transform: [{ translateY: dragY.get() }] }));
  const sized = useSharedValue(false);
  const heightStyle = useAnimatedStyle(() => {
    if (height.get() < 0) return {};
    return { height: sized.get() ? withSpring(height.get(), PANEL_SPRING) : height.get() };
  });
  // The press that ends a drag isn't also a tap: taps are ignored until just after a drag ends.
  const tapsAfter = useSharedValue(0);
  const drag = Gesture.Pan()
    .activeOffsetY([-10, 10])
    .failOffsetX([-20, 20])
    .onStart(() => {
      tapsAfter.set(Infinity);
      speed.start();
    })
    .onUpdate((event) => {
      const y = event.translationY;
      dragY.set(open && y > 0 ? y : rubberband(y, height.get()));
      speed.sample(event.translationY);
    })
    .onEnd((event) => {
      const velocity = speed.release();
      const landing = event.translationY + projectedDistance(velocity);
      if (open ? landing > height.get() / 3 : landing < -40) scheduleOnRN(onToggle);
      dragY.set(withSpring(0, { ...SNAP_BACK_SPRING, velocity }));
    })
    .onFinalize(() => {
      // Only a drag that got going holds off taps; a plain tap ends here too.
      if (tapsAfter.get() === Infinity) tapsAfter.set(now() + 50);
    });

  return (
    // Opening and closing spring the height (not a layout transition: on web those animate with
    // transform: scale, which stretched the text on close); the body fades in. Skipped under reduced motion.
    <Animated.View style={[styles.drawer, overlaySurface(theme), dragStyle, heightStyle]}>
      {above ? (
        <View pointerEvents="box-none" style={styles.above}>
          {above}
        </View>
      ) : null}
      <View style={styles.clip}>
        <View
          onLayout={(e) => {
            // The first size applies at once; later ones spring.
            if (height.get() >= 0) sized.set(true);
            height.set(e.nativeEvent.layout.height);
          }}
          style={styles.content}>
          <GestureDetector gesture={drag}>
            <Pressable
              {...HOVER_GRAB}
              accessibilityRole="button"
              accessibilityState={{ expanded: open }}
              accessibilityLabel={open ? `Close ${label}` : `Open ${label}`}
              onPress={() => {
                if (Date.now() >= tapsAfter.get()) onToggle();
              }}
              style={styles.grab}>
              <View {...GRAB_HANDLE} style={[styles.handle, { backgroundColor: theme.textSecondary }]} />
              <View style={styles.headerRow}>
                <View style={styles.header}>{header}</View>
                {/* Says there is more, and which way it goes. */}
                {children ? (
                  <View {...EASE_CHANGE} style={{ transform: [{ rotate: open ? '0deg' : '180deg' }] }}>
                    <Icon name="chevronDown" color={theme.textSecondary} size={22} />
                  </View>
                ) : null}
              </View>
            </Pressable>
          </GestureDetector>
          {footer}
          {open && children ? (
            <Animated.View entering={FadeIn.duration(200).delay(60)} style={styles.body}>
              {children}
            </Animated.View>
          ) : null}
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    // Over a wide window's building card, so the search's results can open across it.
    zIndex: 2,
    paddingHorizontal: OVERLAY_EDGE,
    paddingBottom: MAP_OVERLAY_BOTTOM + OVERLAY_EDGE,
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  overlayWide: { right: undefined, width: PANEL_WIDTH + OVERLAY_EDGE * 2 },
  chip: {
    flexShrink: 1,
    minHeight: TOUCH_TARGET,
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Radius.pill,
  },
  drawer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: MAP_OVERLAY_BOTTOM,
    borderTopLeftRadius: Radius.panel,
    borderTopRightRadius: Radius.panel,
  },
  // Clips the content while the height springs; the measured content sets where it springs to.
  clip: {
    flexGrow: 1,
    flexShrink: 1,
    minHeight: 0,
    overflow: 'hidden',
  },
  content: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.three },
  panel: { alignSelf: 'stretch', flexShrink: 1, minHeight: 0, borderRadius: Radius.panel, overflow: 'hidden' },
  panelHead: { padding: Spacing.three },
  panelScroll: { flexShrink: 1, borderTopWidth: StyleSheet.hairlineWidth },
  panelBody: { padding: Spacing.three, gap: Spacing.two },
  // At the foot of the column, whatever the panel's height.
  panelBelow: { marginTop: 'auto' },
  above: {
    position: 'absolute',
    left: OVERLAY_EDGE,
    right: OVERLAY_EDGE,
    bottom: '100%',
    marginBottom: OVERLAY_EDGE,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  grab: { paddingTop: Spacing.two },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  header: { flex: 1, gap: Spacing.half },
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 5,
    borderRadius: 3,
    opacity: 0.35,
    marginBottom: Spacing.two,
  },
  body: { gap: Spacing.two, paddingTop: Spacing.three },
});
