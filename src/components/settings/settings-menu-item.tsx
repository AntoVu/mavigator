import { Pressable, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { RIPPLE } from '@/components/ui/ripple';
import { useTheme } from '@/hooks/use-theme';

type SettingsMenuItemProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  /** Red text, for a row that deletes something. */
  danger?: boolean;
  /** The current choice, shown in gray before the chevron (e.g. "System" on Theme). */
  value?: string;
};

// disabled=true renders a dimmed, non-interactive row rather than faking a
// destination screen — the wireframe names these but nothing behind them is
// built yet (Iteration 2+), and a dead-end "coming soon" page isn't clearer
// than an honestly-disabled row.
export function SettingsMenuItem({ label, onPress, disabled, danger, value }: SettingsMenuItemProps) {
  const theme = useTheme();
  return (
    <Pressable {...RIPPLE} accessibilityRole="button" onPress={onPress} disabled={disabled} style={[styles.button, disabled && styles.disabled]}>
      <ThemedView type="backgroundElement" style={styles.row}>
        <ThemedText style={styles.label} themeColor={disabled ? 'textSecondary' : danger ? 'danger' : 'text'}>
          {label}
        </ThemedText>
        {value ? (
          <ThemedText type="small" themeColor="textSecondary">
            {value}
          </ThemedText>
        ) : null}
        {danger ? null : (
          <Svg width={16} height={16} viewBox="0 0 24 24" aria-hidden>
            <Path d="M9 6l6 6-6 6" stroke={theme.textSecondary} strokeWidth={2.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        )}
      </ThemedView>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // The row's rounding, so the press ripple has the same corners.
  button: { borderRadius: 12 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.three,
    borderRadius: 12,
  },
  label: { flex: 1, fontWeight: 500 },
  disabled: {
    opacity: 0.6,
  },
});
