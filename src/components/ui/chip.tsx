import { Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { HOVER_FILL } from '@/components/ui/ripple';

/**
 * A small outlined pill button, filled in the primary color when selected: days, report kinds, Avoid crowds, Go around/Keep,
 * Settings > Developer. Same look as the building card's buttons.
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
  chip: { borderWidth: 1.5, paddingHorizontal: Spacing.two + 4, paddingVertical: Spacing.one + 2, borderRadius: 999 },
  dimmed: { opacity: 0.5 },
});
