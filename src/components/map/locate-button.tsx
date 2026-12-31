import { Pressable, StyleSheet } from 'react-native';

import { mapCommands } from '@/components/map/map-commands';
import { overlaySurface } from '@/components/map/map-legend';
import { Icon } from '@/components/ui/icon';
import { RIPPLE } from '@/components/ui/ripple';
import { CAMPUS_BOUNDS } from '@/constants/campus';
import { TOUCH_TARGET } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { showToast } from '@/state/feedback';
import { locationPermissionStore, userLocationStore } from '@/state/user-location';

/** Brings the map back to where you are, or says why it can't. */
export function LocateButton() {
  const theme = useTheme();
  const locate = () => {
    const here = userLocationStore.get()?.coordinate;
    if (!here) {
      const permission = locationPermissionStore.get();
      showToast(
        permission === 'denied' || permission === 'unavailable'
          ? 'Location is off for this site. Press and hold the map to drop a pin instead.'
          : 'Still finding your location. Try again in a moment.'
      );
      return;
    }
    const { minLat, maxLat, minLng, maxLng } = CAMPUS_BOUNDS;
    if (here.lat < minLat || here.lat > maxLat || here.lng < minLng || here.lng > maxLng) {
      showToast("You're not on campus right now, so you're off this map.");
      return;
    }
    mapCommands.centerOn?.(here);
  };
  return (
    <Pressable {...RIPPLE} accessibilityRole="button" accessibilityLabel="Show my location" onPress={locate} style={[styles.button, overlaySurface(theme)]}>
      <Icon name="locate" color={theme.primary} size={20} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: TOUCH_TARGET, height: TOUCH_TARGET, borderRadius: TOUCH_TARGET / 2, alignItems: 'center', justifyContent: 'center' },
});
