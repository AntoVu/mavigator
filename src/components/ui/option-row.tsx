import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { withOpacity } from '@/constants/schedule';
import { useTheme } from '@/hooks/use-theme';
import { HOVER_FILL } from '@/components/ui/ripple';

type OptionRowProps = {
  label: string;
  /** Second line under the label, e.g. "Example: 2:30 PM". */
  description?: string;
  selected: boolean;
  onPress: () => void;
  /** 'checkbox' for a single on/off row; radio (pick one of a list) by default. */
  role?: 'radio' | 'checkbox';
};

// One pick-one-of-many row, with a radio dot (or a switch, for a single on/off row). Shared by
// every settings list (Theme, Time Standard, Measurement Units, Parking Permit) and the Parking
// tab's permit sheet, so they all look and behave the same.
export function OptionRow({ label, description, selected, onPress, role = 'radio' }: OptionRowProps) {
  const theme = useTheme();
  return (
    <Pressable
      {...HOVER_FILL}
      accessibilityRole={role}
      aria-checked={role === 'checkbox' ? selected : undefined}
      aria-selected={role === 'radio' ? selected : undefined}
      accessibilityLabel={label}
      onPress={onPress}
      style={styles.pressable}>
      <ThemedView
        type="backgroundElement"
        style={[styles.option, { borderColor: selected && role === 'radio' ? theme.primary : 'transparent' }]}>
        <View style={styles.row}>
          <View style={styles.labels}>
            <ThemedText style={styles.label}>{label}</ThemedText>
            {description ? (
              <ThemedText type="small" themeColor="textSecondary">
                {description}
              </ThemedText>
            ) : null}
          </View>
          {role === 'checkbox' ? (
            <View
              testID="option-switch"
              style={[styles.track, { backgroundColor: selected ? theme.primary : withOpacity(theme.textSecondary, 0.35) }]}>
              <View style={[styles.knob, selected && styles.knobOn, { backgroundColor: selected ? theme.onPrimary : theme.background }]} />
            </View>
          ) : (
            <View testID="option-radio" style={[styles.radio, { borderColor: selected ? theme.primary : theme.textSecondary }]}>
              {selected ? <View style={[styles.radioDot, { backgroundColor: theme.primary }]} /> : null}
            </View>
          )}
        </View>
      </ThemedView>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // The rounding is repeated here so the hover shade has the same corners.
  pressable: { borderRadius: 12, marginBottom: Spacing.two },
  option: {
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.three,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.three,
  },
  labels: {
    flex: 1,
  },
  label: { fontWeight: 500 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
  track: { width: 44, height: 26, borderRadius: 13, padding: 3, justifyContent: 'center' },
  knob: { width: 20, height: 20, borderRadius: 10 },
  knobOn: { alignSelf: 'flex-end' },
});
