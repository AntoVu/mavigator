import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { BuildingPreview } from '@/components/map/building-preview';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { PointOfInterest } from '@/types/map';

/**
 * Shown while a building's indoor map downloads: its outline in gray, gently pulsing (still under
 * reduced motion), with a line saying what is coming. It has the floor plan's shape, so the plan
 * appears in the same place.
 */
export function IndoorLoading({ poi, height = 260 }: { poi: PointOfInterest; height?: number }) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (!reduceMotion) pulse.set(withRepeat(withTiming(0.45, { duration: 800 }), -1, true));
  }, [pulse, reduceMotion]);
  const pulseStyle = useAnimatedStyle(() => ({ opacity: pulse.get() }));

  return (
    <View accessibilityRole="progressbar" accessibilityLabel={`Loading the ${poi.name} floor plan`} style={styles.container}>
      <Animated.View style={pulseStyle}>
        <BuildingPreview poi={poi} height={height} color={theme.textSecondary} />
      </Animated.View>
      <ThemedText type="small" themeColor="textSecondary" style={styles.caption}>
        Loading the floor plan…
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignSelf: 'stretch', alignItems: 'center' },
  caption: { marginTop: Spacing.two },
});
