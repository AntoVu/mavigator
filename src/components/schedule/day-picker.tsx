import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { HOVER_FILL } from '@/components/ui/ripple';
import { Radius, TOUCH_TARGET } from '@/constants/theme';
import { WEEKDAY_NAMES, WEEKDAY_SHORT } from '@/context/schedule-context';
import { useTheme } from '@/hooks/use-theme';

/** Sunday to Saturday, all the same size across the row. `selected` holds weekday numbers (0 = Sunday). */
export function DayPicker({
  selected,
  onToggle,
  label,
  today,
}: {
  selected: number[];
  onToggle: (day: number) => void;
  label: string;
  /** Today's weekday number, shown in the primary color so it is easy to come back to. */
  today?: number | null;
}) {
  const theme = useTheme();
  return (
    <View accessibilityLabel={label} style={styles.row}>
      {WEEKDAY_SHORT.map((short, day) => {
        const on = selected.includes(day);
        return (
          <Pressable
            {...HOVER_FILL}
            key={day}
            accessibilityRole="button"
            accessibilityLabel={WEEKDAY_NAMES[day]}
            accessibilityState={{ selected: on }}
            aria-pressed={on}
            onPress={() => onToggle(day)}
            style={[styles.day, { backgroundColor: on ? theme.primary : theme.card, borderColor: on ? theme.primary : theme.border }]}>
            <ThemedText type="smallBold" style={{ color: on ? theme.onPrimary : day === today ? theme.primary : theme.text }}>
              {short}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6 },
  day: {
    flexGrow: 1,
    flexBasis: 0,
    height: TOUCH_TARGET,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
