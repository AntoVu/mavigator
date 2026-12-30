import { usePathname, useRouter } from 'expo-router';
import {
  TabList,
  TabListProps,
  Tabs,
  TabSlot,
  TabTrigger,
  TabTriggerSlotProps,
} from 'expo-router/ui';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Polygon } from 'react-native-svg';

import { TabIcon, type TabIconName } from '@/components/tab-icons';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { withOpacity } from '@/constants/schedule';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useWideLayout } from '@/hooks/use-wide-layout';

// On a phone, a bottom tab bar like the native one, laid out in flow (not floating) so it never
// covers the screen above it. On a wide window, a rail down the left side (row-reverse: the list is
// declared after the slot).
export default function AppTabs() {
  const wide = useWideLayout();
  const router = useRouter();
  const pathname = usePathname();
  // Pressing the tab you're in goes back to its first screen. After a reload or a shared link that screen isn't
  // underneath to go back to, so open it.
  const pressTab = (href: '/map' | '/schedule' | '/parking' | '/settings') => () => {
    if (pathname.startsWith(`${href}/`) && !router.canDismiss()) router.replace(href);
  };
  return (
    <Tabs style={[styles.tabs, wide && styles.tabsWide]}>
      <TabSlot style={styles.slot} />
      <TabList asChild>
        <CustomTabList>
          <TabTrigger name="map" href="/map" onPress={pressTab('/map')} asChild>
            <TabButton icon="map">Map</TabButton>
          </TabTrigger>
          <TabTrigger name="schedule" href="/schedule" onPress={pressTab('/schedule')} asChild>
            <TabButton icon="schedule">Schedule</TabButton>
          </TabTrigger>
          <TabTrigger name="parking" href="/parking" onPress={pressTab('/parking')} asChild>
            <TabButton icon="parking">Parking</TabButton>
          </TabTrigger>
          <TabTrigger name="settings" href="/settings" onPress={pressTab('/settings')} asChild>
            <TabButton icon="settings">Settings</TabButton>
          </TabTrigger>
        </CustomTabList>
      </TabList>
    </Tabs>
  );
}

function TabButton({
  children,
  isFocused,
  icon,
  ...props
}: TabTriggerSlotProps & { icon: TabIconName }) {
  const theme = useTheme();
  const wide = useWideLayout();

  return (
    <Pressable
      {...props}
      accessibilityRole="tab"
      style={({ hovered }: { hovered?: boolean }) => [
        styles.tabButton,
        wide ? styles.railButton : styles.barButton,
        wide && hovered && !isFocused && { backgroundColor: theme.backgroundElement },
        wide && isFocused && { backgroundColor: withOpacity(theme.primary, 0.12) },
      ]}>
      <View style={styles.tabIcon}>
        <TabIcon name={icon} color={isFocused ? theme.primary : theme.textSecondary} />
      </View>
      <ThemedText
        type="small"
        themeColor={isFocused ? 'primary' : 'textSecondary'}
        style={styles.tabLabel}>
        {children}
      </ThemedText>
    </Pressable>
  );
}

function CustomTabList({ children, ...props }: TabListProps) {
  // Clears the iPhone home bar (needs viewport-fit=cover, set in +html.tsx).
  const { bottom } = useSafeAreaInsets();
  const wide = useWideLayout();
  const theme = useTheme();
  if (wide) {
    return (
      // The page color, not the map's gray, with a hairline, so the rail reads as apart from the map.
      <ThemedView
        {...props}
        type="background"
        style={[styles.rail, { borderRightColor: theme.border }]}>
        <View style={styles.logo} accessibilityLabel="Mavigator">
          <MavigatorPin />
        </View>
        {children}
      </ThemedView>
    );
  }
  return (
    <ThemedView
      {...props}
      type="backgroundElement"
      style={[styles.tabList, { paddingBottom: Spacing.one + bottom, borderTopColor: theme.border }]}>
      {children}
    </ThemedView>
  );
}

/** The app icon's pin (assets/images/icon-transparent.svg), at the top of the rail. */
function MavigatorPin() {
  return (
    <Svg width={28} height={44} viewBox="226 58 572 908">
      <Path
        d="M 512 962.0 C 413.6 708.9 230.75 540.1 230.75 343.2 A 281.25 281.25 0 1 1 793.25 343.2 C 793.25 540.1 610.4 708.9 512 962.0 Z"
        fill="#0064B1"
      />
      <Circle cx={512} cy={343.2} r={174.4} fill="#FFFFFF" />
      <Polygon
        points="512.0,213.9 543.6,311.0 645.7,311.0 563.1,371.1 594.7,468.3 512.0,408.2 429.3,468.3 460.9,371.1 378.3,311.0 480.4,311.0"
        fill="#F58025"
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  tabs: {
    flex: 1,
  },
  tabsWide: {
    flexDirection: 'row-reverse',
  },
  slot: {
    flex: 1,
  },
  tabList: {
    flexDirection: 'row',
    paddingTop: Spacing.one + 2,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  rail: {
    width: 88,
    borderRightWidth: 1,
    alignItems: 'stretch',
    gap: Spacing.one,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.three,
  },
  logo: {
    alignItems: 'center',
    marginBottom: Spacing.three,
  },
  tabButton: {
    alignItems: 'center',
    paddingVertical: Spacing.one,
  },
  barButton: {
    flex: 1,
  },
  railButton: {
    paddingVertical: Spacing.two,
    borderRadius: 12,
  },
  tabIcon: {
    marginBottom: Spacing.half,
  },
  // One weight, focused or not: the color says which, and the words don't change width.
  tabLabel: { fontSize: 12, lineHeight: 16, fontWeight: 600 },
});
