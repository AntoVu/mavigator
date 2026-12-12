import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { MAP_OVERLAY_BOTTOM, overlaySurface } from '@/components/map/map-legend';
import { now, PANEL_SPRING, projectedDistance, rubberband, SNAP_BACK_SPRING, useDragVelocity } from '@/components/ui/drag-physics';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { PANEL_WIDTH, useWideLayout } from '@/hooks/use-wide-layout';
import { GRAB_HANDLE, HOVER_FILL, HOVER_GRAB } from '@/components/ui/ripple';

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
 * The sheet along the bottom of a full-screen map: a handle and a short summary while closed,
 * more below it when open. Tapping the summary, or dragging it up or down, opens and closes it.
 */
export function MapDrawer({
  open,
  onToggle,
  label,
  header,
  footer,
  above,
  children,
}: {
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
}) {
  const theme = useTheme();
  const wide = useWideLayout();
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
    <Animated.View style={[styles.drawer, wide && styles.drawerWide, overlaySurface(theme), dragStyle, heightStyle]}>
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
              style={styles.header}>
              <View {...GRAB_HANDLE} style={[styles.handle, { backgroundColor: theme.textSecondary }]} />
              {header}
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
  chip: {
    flexShrink: 1,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: 999,
  },
  drawer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: MAP_OVERLAY_BOTTOM,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  // Clips the content while the height springs; the measured content sets where it springs to.
  clip: {
    flexGrow: 1,
    flexShrink: 1,
    minHeight: 0,
    overflow: 'hidden',
  },
  content: {
    paddingHorizontal: Spacing.three,
    paddingBottom: OVERLAY_EDGE,
  },
  // A wide window has room beside the map's middle: a panel at the lower left, rounded all round.
  drawerWide: {
    left: OVERLAY_EDGE,
    right: undefined,
    bottom: OVERLAY_EDGE,
    width: PANEL_WIDTH,
    borderRadius: 20,
  },
  above: {
    position: 'absolute',
    left: OVERLAY_EDGE,
    right: OVERLAY_EDGE,
    bottom: '100%',
    marginBottom: OVERLAY_EDGE,
    alignItems: 'flex-start',
  },
  header: {
    alignItems: 'center',
    gap: 2,
    paddingTop: Spacing.two,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    opacity: 0.4,
    marginBottom: Spacing.two,
  },
  body: {
    gap: Spacing.two,
    paddingTop: Spacing.two,
  },
});
