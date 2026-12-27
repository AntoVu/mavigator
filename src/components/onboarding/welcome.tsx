import { useState } from 'react';
import { Image, Modal, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { EASE_CHANGE } from '@/components/ui/ripple';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { finishWelcome, useShowWelcome } from '@/state/onboarding';

const PAGES = [
  {
    title: 'Welcome to Mavigator',
    body: 'Find your way around UTA: any building, the room your class is in, and where your permit lets you park.',
  },
  {
    title: 'Set yourself up',
    body: 'Add your classes on the Schedule tab, or import them from MyMav . Pick your parking permit on the Parking tab. Mavigator then plans your walk and your parking.',
  },
  {
    title: 'Find anything',
    body: 'Search for a building, a room like NH 340, or the nearest restroom. Tap a building on the map to look inside.',
  },
];

/**
 * The first-launch welcome: three short pages, with Skip. Shown once, after the loading screen;
 * Settings > How to use Mavigator shows it again. Mounted once in _layout.tsx.
 */
export function Welcome() {
  const show = useShowWelcome();
  const theme = useTheme();
  const [page, setPage] = useState(0);
  const last = page === PAGES.length - 1;

  const close = () => {
    finishWelcome();
    setPage(0);
  };

  return (
    <Modal visible={show} transparent animationType="fade" onRequestClose={close}>
      <View style={styles.backdrop}>
        <View tabIndex={-1} accessibilityLabel="Welcome" style={[styles.card, { backgroundColor: theme.surface }]}>
          <Image source={require('@/assets/images/splash-icon.png')} style={styles.logo} resizeMode="contain" />
          {/* As tall as the longest page, so the buttons stay under the finger from page to page. */}
          <View style={styles.words}>
            <ThemedText type="subtitle" style={styles.centered}>
              {PAGES[page].title}
            </ThemedText>
            <ThemedText themeColor="textSecondary" style={styles.centered}>
              {PAGES[page].body}
            </ThemedText>
          </View>

          <View style={styles.dots} accessibilityLabel={`Page ${page + 1} of ${PAGES.length}`}>
            {PAGES.map((_, index) => (
              <View
                {...EASE_CHANGE}
                key={index}
                style={[styles.dot, { backgroundColor: index === page ? theme.primary : theme.backgroundSelected }]}
              />
            ))}
          </View>

          <View style={styles.buttons}>
            <Button label={last ? 'Get started' : 'Next'} onPress={() => (last ? close() : setPage(page + 1))} />
            {/* Kept, unseen, on the last page so nothing moves. */}
            <View style={last && styles.gone} pointerEvents={last ? 'none' : 'auto'}>
              <Button kind="quiet" label="Skip" disabled={last} onPress={close} />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', padding: Spacing.four, backgroundColor: 'rgba(0, 0, 0, 0.4)' },
  card: { borderRadius: Radius.panel + 4, padding: Spacing.four, gap: Spacing.three, maxWidth: 400, width: '100%', alignSelf: 'center' },
  logo: { width: 72, height: 72, alignSelf: 'center' },
  words: { gap: Spacing.two, minHeight: 190 },
  centered: { textAlign: 'center' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: Spacing.two },
  dot: { width: 8, height: 8, borderRadius: 4 },
  buttons: { gap: Spacing.one },
  gone: { opacity: 0 },
});
