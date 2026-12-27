import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon, type IconName } from '@/components/ui/icon';
import { EASE_CHANGE, HOVER_FILL } from '@/components/ui/ripple';
import { withOpacity } from '@/constants/schedule';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type OptionRowProps = {
  label: string;
  /** Second line under the label, e.g. "Follow the device's light or dark mode". */
  description?: string;
  selected: boolean;
  onPress: () => void;
  /** 'checkbox' for a single on/off row; radio (pick one of a list) by default. */
  role?: 'radio' | 'checkbox';
  icon?: IconName;
};

/**
 * One pick-one-of-many row, checked when it is the choice (or a switch, for a single on/off row). Goes in a
 * ListGroup. Shared by Settings, the parking passes, the start picker and the building picker.
 */
export function OptionRow({ label, description, selected, onPress, role = 'radio', icon }: OptionRowProps) {
  const theme = useTheme();
  return (
    <Pressable
      {...HOVER_FILL}
      accessibilityRole={role === 'checkbox' ? 'switch' : 'radio'}
      aria-checked={selected}
      accessibilityLabel={label}
      accessibilityHint={description}
      onPress={onPress}
      style={styles.row}>
      {icon ? <Icon name={icon} color={theme.textSecondary} size={20} /> : null}
      <View style={styles.labels}>
        <ThemedText type="label" themeColor={selected && role === 'radio' ? 'primary' : 'text'}>
          {label}
        </ThemedText>
        {description ? (
          <ThemedText type="small" themeColor="textSecondary">
            {description}
          </ThemedText>
        ) : null}
      </View>
      {role === 'checkbox' ? (
        <View
          {...EASE_CHANGE}
          testID="option-switch"
          style={[styles.track, { backgroundColor: selected ? theme.primary : withOpacity(theme.textSecondary, 0.35) }]}>
          <View
            {...EASE_CHANGE}
            style={[styles.knob, { backgroundColor: selected ? theme.onPrimary : '#ffffff', transform: [{ translateX: selected ? 20 : 0 }] }]}
          />
        </View>
      ) : (
        // The check's room is kept when it is off, so the words never move.
        <View testID="option-radio" style={styles.check}>
          {selected ? <Icon name="check" color={theme.primary} size={22} /> : null}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three - 4,
    minHeight: 52,
    paddingVertical: Spacing.two + 2,
    paddingHorizontal: Spacing.three,
  },
  labels: { flex: 1 },
  check: { width: 22, height: 22 },
  track: { width: 50, height: 30, borderRadius: 15, padding: 2, justifyContent: 'center' },
  knob: { width: 26, height: 26, borderRadius: 13, boxShadow: '0 1px 3px rgba(0, 0, 0, 0.2)' },
});
