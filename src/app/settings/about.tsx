import { Stack, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Pressable, StyleSheet, View } from 'react-native';

import { SettingsMenuItem } from '@/components/settings/settings-menu-item';
import { ThemedText } from '@/components/themed-text';
import { ListGroup } from '@/components/ui/list-group';
import { Page } from '@/components/ui/page';
import { HOVER_TEXT } from '@/components/ui/ripple';
import { Spacing } from '@/constants/theme';

const OSM_COPYRIGHT_URL = 'https://www.openstreetmap.org/copyright';

/**
 * Credits for the data the map is built from, and the links to Privacy and Terms of use.
 *
 * Not optional decoration: the campus geometry comes from OpenStreetMap under the Open
 * Database License, which requires the source be credited wherever the data is shown.
 */
export default function AboutScreen() {
  const router = useRouter();
  return (
    <Page>
      <Stack.Screen options={{ headerShown: true, title: 'About' }} />
      <View style={styles.section}>
        <ThemedText type="subtitle">Mavigator</ThemedText>
        <ThemedText themeColor="textSecondary">
          A campus navigation app for UT Arlington, built by CSE 3311 Team 7. A student project, not
          affiliated with or endorsed by UTA.
        </ThemedText>
      </View>

      <View style={styles.section}>
        <ThemedText type="label">Map data</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Building outlines, parking areas, streets and walking paths are © OpenStreetMap
          contributors, made available under the Open Database License (ODbL).
        </ThemedText>
        <Pressable
          {...HOVER_TEXT}
          accessibilityRole="link"
          accessibilityLabel="Open the OpenStreetMap copyright page"
          onPress={() => void WebBrowser.openBrowserAsync(OSM_COPYRIGHT_URL)}>
          <ThemedText type="linkPrimary">openstreetmap.org/copyright</ThemedText>
        </Pressable>
      </View>
      <View style={styles.section}>
        <ThemedText type="label">Parking rules</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Permit rules are our reading of UTA Parking and Transportation Services&apos; maps and may be
          out of date. Always check the signs posted at a lot: they are what is enforced.
        </ThemedText>
      </View>
      <View style={styles.section}>
        <ThemedText type="label">Indoor maps</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Hallways, rooms and stairs were traced from UTA&apos;s building evacuation diagrams. The
          diagrams themselves are not included.
        </ThemedText>
      </View>
      <ListGroup>
        <SettingsMenuItem label="Privacy" onPress={() => router.push('/settings/privacy')} />
        <SettingsMenuItem label="Terms of use" onPress={() => router.push('/settings/terms')} />
      </ListGroup>
    </Page>
  );
}

const styles = StyleSheet.create({ section: { gap: Spacing.one, paddingHorizontal: Spacing.two } });
