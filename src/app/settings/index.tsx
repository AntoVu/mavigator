import { useRouter } from 'expo-router';
import { Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ICON_ROW_INSET, SettingsChoice, SettingsMenuItem } from '@/components/settings/settings-menu-item';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { confirmAction } from '@/components/ui/alert';
import { ListGroup } from '@/components/ui/list-group';
import { OptionRow } from '@/components/ui/option-row';
import { Segmented } from '@/components/ui/segmented';
import { NO_PERMIT } from '@/constants/parking-permits';
import { Spacing } from '@/constants/theme';
import { useSchedule } from '@/context/schedule-context';
import { findBuilding } from '@/data/buildings';
import { useHasHydrated } from '@/hooks/use-has-hydrated';
import { CONTENT_MAX_WIDTH } from '@/hooks/use-wide-layout';
import { distanceUnitStore, useDistanceUnit } from '@/state/distance-unit';
import { useHome } from '@/state/home';
import { useSelectedParkingPermit } from '@/state/parking-permit';
import { forgetEverything } from '@/state/persist';
import { staffRoutesStore, useStaffRoutes } from '@/state/staff-routes';
import { setThemePreference, useThemePreference } from '@/state/theme-preference';
import { timeFormatStore, useTimeFormat } from '@/state/time-format';

const THEMES = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const;
const TIMES = [
  { value: '12-hour', label: '12-hour' },
  { value: '24-hour', label: '24-hour' },
] as const;
const UNITS = [
  { value: 'imperial', label: 'Miles' },
  { value: 'metric', label: 'Kilometers' },
] as const;

/** Deletes everything saved on this device and starts over on the map, like a first visit. */
async function resetMavigator(goToMap: () => void) {
  const ok = await confirmAction(
    'Reset Mavigator?',
    'This deletes your classes, parking permit, home and settings from this device. You can’t undo it.',
    'Reset',
    true
  );
  if (!ok) return;
  forgetEverything();
  goToMap();
  window.location.reload();
}

/** Everything on one page: what is yours, how the app looks and counts (each choice a tap, no page of its own), and help. */
export default function SettingsScreen() {
  const router = useRouter();
  const { top } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // The build's page has no window: the phone's layout until hydrated.
  const hydrated = useHasHydrated();
  const stacked = !hydrated || width < 560;
  const { classes } = useSchedule();
  const permit = useSelectedParkingPermit();
  const home = findBuilding(useHome() ?? '');
  const theme = useThemePreference();
  const timeFormat = useTimeFormat();
  const distanceUnit = useDistanceUnit();
  const staffRoutes = useStaffRoutes();
  const choice = stacked ? undefined : styles.choice;

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: top + Spacing.three }]}>
        <ThemedText type="subtitle" accessibilityRole="header" style={styles.title}>
          Settings
        </ThemedText>

        <ListGroup title="Your Profile" inset={ICON_ROW_INSET}>
          <SettingsMenuItem
            icon="calendar"
            label="Schedule"
            value={classes.length ? `${classes.length} ${classes.length === 1 ? 'class' : 'classes'}` : 'No classes'}
            onPress={() => router.navigate('/schedule')}
          />
          <SettingsMenuItem icon="import" label="Import from MyMav" onPress={() => router.push('/settings/profile/import')} />
          <SettingsMenuItem
            icon="car"
            label="Parking permit"
            value={permit === NO_PERMIT ? 'None' : permit}
            onPress={() => router.push('/settings/profile/parking-permit')}
          />
          <SettingsMenuItem
            icon="home"
            label="On-campus residence"
            value={home?.name ?? 'Not set'}
            onPress={() => router.push('/settings/profile/residence')}
          />
        </ListGroup>

        <ListGroup title="App Customization" inset={ICON_ROW_INSET}>
          <SettingsChoice icon="theme" label="Theme" stacked={stacked}>
            <Segmented label="Theme" options={THEMES} value={theme} onChange={setThemePreference} style={choice} />
          </SettingsChoice>
          <SettingsChoice icon="clock" label="Time" stacked={stacked}>
            <Segmented label="Time" options={TIMES} value={timeFormat} onChange={timeFormatStore.set} style={choice} />
          </SettingsChoice>
          <SettingsChoice icon="ruler" label="Distance" stacked={stacked}>
            <Segmented label="Distance" options={UNITS} value={distanceUnit} onChange={distanceUnitStore.set} style={choice} />
          </SettingsChoice>
          <OptionRow
            icon="key"
            role="checkbox"
            label="Staff-only doors"
            description="For staff with a keycard: indoor routes may use them."
            selected={staffRoutes}
            onPress={() => staffRoutesStore.set(!staffRoutes)}
          />
        </ListGroup>

        <ListGroup inset={ICON_ROW_INSET}>
          <SettingsMenuItem icon="help" label="How to use Mavigator" onPress={() => router.push('/settings/help')} />
          <SettingsMenuItem icon="info" label="About" onPress={() => router.push('/settings/about')} />
          {/* Desk-testing switches: on the dev server (localhost, LAN, tunnel), never on the live site. */}
          {__DEV__ ? <SettingsMenuItem icon="code" label="Developer" onPress={() => router.push('/settings/developer')} /> : null}
        </ListGroup>

        {/* Web only: the app saves nothing on native, so there is nothing to reset. */}
        {Platform.OS === 'web' ? (
          <View>
            <ListGroup footer="Everything is saved on this device only.">
              <SettingsMenuItem label="Reset Mavigator" danger onPress={() => void resetMavigator(() => router.replace('/map'))} />
            </ListGroup>
          </View>
        ) : null}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: {
    width: '100%',
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.five,
    gap: Spacing.four,
  },
  title: { paddingHorizontal: Spacing.one },
  choice: { width: 300 },
});
