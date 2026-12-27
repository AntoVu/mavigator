import { useEffect } from 'react';
import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import AppTabs from '@/components/app-tabs';
import { Welcome } from '@/components/onboarding/welcome';
import { Feedback } from '@/components/ui/feedback';
import { Colors } from '@/constants/theme';
import { ScheduleProvider } from '@/context/schedule-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useDeviceLocation } from '@/hooks/use-device-location';
import { useHasHydrated } from '@/hooks/use-has-hydrated';
import { avoidCrowdsStore } from '@/state/avoid-crowds';
import { staffRoutesStore } from '@/state/staff-routes';
import { homeStore } from '@/state/home';
import { startPointStore } from '@/state/start-point';
import { themePreferenceStore } from '@/state/theme-preference';
import { normalizePermitChoice } from '@/constants/parking-permits';
import { parkingPermitStore } from '@/state/parking-permit';
import { distanceUnitStore } from '@/state/distance-unit';
import { persist } from '@/state/persist';
import { timeFormatStore } from '@/state/time-format';

void SplashScreen.preventAutoHideAsync();

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const hasHydrated = useHasHydrated();

  useEffect(() => {
    if (!hasHydrated) return;

    const cleanupParkingPermit = persist(parkingPermitStore, 'parkingPermit');
    // A pass saved under an old name (the two reduced-rate passes) loads as its current one.
    parkingPermitStore.set(normalizePermitChoice(parkingPermitStore.get()));
    const cleanupTheme = persist(themePreferenceStore, 'themePreference');
    const cleanupStartPoint = persist(startPointStore, 'startPoint');
    const cleanupDistanceUnit = persist(distanceUnitStore, 'distanceUnit');
    const cleanupTimeFormat = persist(timeFormatStore, 'timeFormat');
    const cleanupAvoidCrowds = persist(avoidCrowdsStore, 'avoidCrowds');
    const cleanupStaffRoutes = persist(staffRoutesStore, 'staffRoutes');
    const cleanupHome = persist(homeStore, 'home');

    return () => {
      cleanupParkingPermit();
      cleanupTheme();
      cleanupStartPoint();
      cleanupDistanceUnit();
      cleanupTimeFormat();
      cleanupAvoidCrowds();
      cleanupStaffRoutes();
      cleanupHome();
    };
  }, [hasHydrated]);
  // Web: the page behind the app (the home-indicator strip in the Home Screen app) takes the tab
  // bar's color from the Settings theme, not just the phone's dark mode (+html.tsx).
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const color = Colors[colorScheme === 'dark' ? 'dark' : 'light'].backgroundElement;
    document.documentElement.style.backgroundColor = color;
    document.body.style.backgroundColor = color;
    // The press ripple's shade (+html.tsx) follows the Settings theme too.
    document.documentElement.setAttribute('data-theme', colorScheme === 'dark' ? 'dark' : 'light');
  }, [colorScheme]);
  // Web: the app is up, so the loading screen can go, the chips over the map can show in their own theme,
  // and a tap made while the page was still starting is carried out (+html.tsx).
  useEffect(() => {
    if (!hasHydrated || typeof document === 'undefined') return;
    const page = globalThis as { __hideSplash?: () => void; __ready?: () => void };
    document.documentElement.removeAttribute('data-waiting');
    page.__hideSplash?.();
    page.__ready?.();
  }, [hasHydrated]);
  // Mounted once here so permission is asked for a single time and every screen shares the fix.
  useDeviceLocation();
  return (
    // Required by react-native-gesture-handler (used by the Map tab's pan/zoom)
    // on Android and web; harmless everywhere else.
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider value={colorScheme === 'dark' ? NAV_DARK : NAV_LIGHT}>
        <ScheduleProvider>
          <AnimatedSplashOverlay />
          <AppTabs />
          <Welcome />
          <Feedback />
        </ScheduleProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

// React Navigation's themes with the app's page color behind screens, not its stock gray: it shows
// beside pages capped to a readable width on a wide window (settings/_layout.tsx).
const NAV_LIGHT = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: Colors.light.background } };
const NAV_DARK = { ...DarkTheme, colors: { ...DarkTheme.colors, background: Colors.dark.background } };
