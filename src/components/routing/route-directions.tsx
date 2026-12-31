import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon, type IconName } from '@/components/ui/icon';
import { HOVER_FILL } from '@/components/ui/ripple';
import { Radius, Spacing, TOUCH_TARGET } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useWideLayout } from '@/hooks/use-wide-layout';
import type { DirectionStep } from '@/routing/directions';
import { formatDistance } from '@/routing/format';
import { useDistanceUnit } from '@/state/distance-unit';

type DirectionListProps = {
  steps: DirectionStep[];
  /** Makes steps tappable (the indoor screen shows that step's floor). */
  onPressStep?: (step: DirectionStep) => void;
  /** Which steps pressing would do something for; the rest stay plain text. All of them by default. */
  canPressStep?: (step: DirectionStep) => boolean;
};

/** What a step does, as a picture: read at a glance while walking. The words are directions.ts's. */
export function stepIcon(text: string): IconName {
  if (/^Arrive|is on your/.test(text)) return 'misc';
  if (/^Turn slightly/.test(text)) return text.endsWith('left') ? 'slightLeft' : 'slightRight';
  if (/^Turn around/.test(text)) return 'around';
  if (/^Turn/.test(text)) return text.endsWith('left') ? 'left' : 'right';
  if (/^Take the elevator/.test(text)) return 'elevator';
  if (/^Take/.test(text)) return 'stairs';
  if (/^(Enter|Exit|Go)/.test(text)) return 'door';
  return 'straight';
}

/**
 * A route's text directions. In a phone's drawer they scroll inside a fixed height, so the map keeps its room;
 * a wide window's panel scrolls as a whole.
 */
export function DirectionList({ steps, onPressStep, canPressStep = () => true }: DirectionListProps) {
  const theme = useTheme();
  const unit = useDistanceUnit();
  const wide = useWideLayout();
  if (steps.length === 0) return null;

  return (
    <ScrollView style={!wide && styles.list} accessibilityLabel="Directions">
      {steps.map((step, index) => (
        <Pressable
          {...HOVER_FILL}
          key={index}
          accessibilityRole={onPressStep && canPressStep(step) ? 'button' : undefined}
          disabled={!onPressStep || !canPressStep(step)}
          onPress={() => onPressStep?.(step)}
          style={styles.step}>
          <Icon name={stepIcon(step.text)} color={index === 0 ? theme.primary : theme.textSecondary} size={22} />
          <View style={[styles.words, { borderBottomColor: index < steps.length - 1 ? theme.border : 'transparent' }]}>
            <ThemedText style={[styles.text, index === 0 && styles.next]}>{step.text}</ThemedText>
            {step.distanceMeters >= 2 ? (
              <ThemedText type="small" themeColor="textSecondary" style={styles.distance}>
                {formatDistance(step.distanceMeters, unit)}
              </ThemedText>
            ) : null}
          </View>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  list: { maxHeight: 264 },
  step: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three - 2, borderRadius: Radius.control },
  words: {
    flex: 1,
    minHeight: TOUCH_TARGET + 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  text: { flex: 1, lineHeight: 22 },
  // The one to do now.
  next: { fontWeight: 600 },
  distance: { fontVariant: ['tabular-nums'] },
});
