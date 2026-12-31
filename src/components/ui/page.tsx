import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Icon } from '@/components/ui/icon';
import { HOVER_FILL } from '@/components/ui/ripple';
import { Radius, Spacing, TOUCH_TARGET } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { CONTENT_MAX_WIDTH } from '@/hooks/use-wide-layout';

/** A scrolling page of groups at a readable width: every Settings page. */
export function Page({ children }: { children: ReactNode }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <ThemedView style={styles.fill}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingBottom: Spacing.five + bottom }]}>
        {children}
      </ScrollView>
    </ThemedView>
  );
}

/**
 * The bar over a page opened from another: Back and the page's name, lined up with the page's text at any width.
 * Pass it to a Stack as `header`.
 */
export function PageHeader({ title, onBack }: { title: string; onBack: () => void }) {
  const theme = useTheme();
  const { top } = useSafeAreaInsets();
  return (
    <ThemedView style={{ paddingTop: top + Spacing.two }}>
      <View style={styles.header}>
        <Pressable {...HOVER_FILL} accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} style={styles.back}>
          <Icon name="back" color={theme.text} size={24} />
        </Pressable>
        <ThemedText type="heading" accessibilityRole="header" numberOfLines={1} style={styles.title}>
          {title}
        </ThemedText>
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: {
    width: '100%',
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    gap: Spacing.four,
  },
  header: {
    width: '100%',
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.two,
    paddingBottom: Spacing.two,
  },
  back: { width: TOUCH_TARGET, height: TOUCH_TARGET, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1 },
});
