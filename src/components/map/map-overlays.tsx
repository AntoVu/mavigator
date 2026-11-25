import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated';

import { MAP_OVERLAY_BOTTOM, overlaySurface } from '@/components/map/map-legend';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { PANEL_WIDTH, useWideLayout } from '@/hooks/use-wide-layout';

/** How far floating controls sit from the screen's edges (and below the status bar). */
export const OVERLAY_EDGE = 12;

const DRAWER_SPRING = LinearTransition.springify().damping(22).stiffness(200);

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
 * more below it when open. Tapping the summary opens and closes it.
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
  // ponytail: tap to open only; add a drag gesture if people try to drag it.
  return (
    // Opening and closing spring the height; the body fades in. Skipped under reduced motion.
    <Animated.View layout={DRAWER_SPRING} style={[styles.drawer, wide && styles.drawerWide, overlaySurface(theme)]}>
      {above ? (
        <View pointerEvents="box-none" style={styles.above}>
          {above}
        </View>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={open ? `Close ${label}` : `Open ${label}`}
        onPress={onToggle}
        style={styles.header}>
        <View style={[styles.handle, { backgroundColor: theme.textSecondary }]} />
        {header}
      </Pressable>
      {footer}
      {open && children ? (
        <Animated.View entering={FadeIn.duration(200).delay(60)} style={styles.body}>
          {children}
        </Animated.View>
      ) : null}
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
