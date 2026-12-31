import { Stack } from 'expo-router';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Page } from '@/components/ui/page';
import { Spacing } from '@/constants/theme';
import { HOVER_TEXT } from '@/components/ui/ripple';

/** Where privacy questions and report-removal requests go (Anthony's project email). */
export const CONTACT_EMAIL = 'anthonyvu.attv@gmail.com';
/** When the Privacy and Terms pages last changed. Update it with their text. */
export const LEGAL_UPDATED = 'November 15, 2026';

export type TextSection = { title: string; lines: string[] };

/** A scrolling page of headed paragraphs ending with the contact email (Settings > About > Privacy, Terms). */
export function TextPage({ title, intro, sections }: { title: string; intro: string; sections: TextSection[] }) {
  return (
    <Page>
      <Stack.Screen options={{ headerShown: true, title }} />
      <ThemedText themeColor="textSecondary" style={styles.section}>
        {intro} Last updated {LEGAL_UPDATED}.
      </ThemedText>
      {sections.map((section) => (
        <View key={section.title} style={styles.section}>
          <ThemedText type="label">{section.title}</ThemedText>
          {section.lines.map((line) => (
            <ThemedText key={line} type="small" themeColor="textSecondary">
              {line}
            </ThemedText>
          ))}
        </View>
      ))}
      <View style={styles.section}>
        <ThemedText type="label">Contact</ThemedText>
        <Pressable
          {...HOVER_TEXT}
          accessibilityRole="link"
          accessibilityLabel={`Email ${CONTACT_EMAIL}`}
          onPress={() => void Linking.openURL(`mailto:${CONTACT_EMAIL}`)}>
          <ThemedText type="linkPrimary">{CONTACT_EMAIL}</ThemedText>
        </Pressable>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({ section: { gap: Spacing.one, paddingHorizontal: Spacing.two } });
