import { Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { HOVER_FILL } from '@/components/ui/ripple';

/**
 * A small outlined pill, filled in the primary color when selected: report kinds, Avoid crowds, Go around/Keep,
 * Settings > Developer. Drawn 36 tall; answers a finger over 44.
 */
export function Chip({
  label,
  selected = false,
  disabled = false,
  accessibilityLabel,
  onPress,
}: {
  label: string;
  selected?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      {...HOVER_FILL}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={{ top: 4, bottom: 4 }}
      style={[
        styles.chip,
        selected ? { borderColor: theme.primary, backgroundColor: theme.primary } : { borderColor: theme.border },
        disabled && styles.dimmed,
      ]}>
      <ThemedText type="smallBold" style={selected && { color: theme.onPrimary }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: { borderWidth: 1, minHeight: 36, justifyContent: 'center', paddingHorizontal: Spacing.three - 2, borderRadius: Radius.pill },
  dimmed: { opacity: 0.5 },
});
