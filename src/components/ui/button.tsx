import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon, type IconName } from '@/components/ui/icon';
import { RIPPLE } from '@/components/ui/ripple';
import { withOpacity } from '@/constants/schedule';
import { Radius, Spacing, TOUCH_TARGET } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type ButtonProps = {
  label: string;
  onPress: () => void;
  /**
   * primary: the one thing this screen is for; tinted: a second good choice beside it; secondary: Cancel and the
   * like; quiet: text only, for what few people need (quietDanger in red); danger: deletes something.
   */
  kind?: 'primary' | 'tinted' | 'secondary' | 'quiet' | 'quietDanger' | 'danger';
  icon?: IconName;
  /** After the label, e.g. a chevron when it leads to another screen. */
  trailingIcon?: IconName;
  disabled?: boolean;
  accessibilityLabel?: string;
  /** A fill of its own (Go inside turns green once you are in the building); the text on it is white. */
  color?: string;
  style?: StyleProp<ViewStyle>;
};

/** Every button in the app: one height, one shape, and at most one `primary` in view. */
export function Button({ label, onPress, kind = 'primary', icon, trailingIcon, disabled = false, accessibilityLabel, color, style }: ButtonProps) {
  const theme = useTheme();
  const fill = {
    primary: theme.primary,
    tinted: withOpacity(theme.primary, 0.12),
    secondary: theme.backgroundSelected,
    quiet: 'transparent',
    quietDanger: 'transparent',
    danger: theme.danger,
  }[kind];
  const ink = color
    ? '#ffffff'
    : { primary: theme.onPrimary, tinted: theme.primary, secondary: theme.text, quiet: theme.primary, quietDanger: theme.danger, danger: theme.background }[kind];
  return (
    <Pressable
      {...RIPPLE}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, (kind === 'quiet' || kind === 'quietDanger') && styles.quiet, { backgroundColor: color ?? fill }, disabled && styles.disabled, style]}>
      {icon ? <Icon name={icon} color={ink} size={18} /> : null}
      <ThemedText type="label" numberOfLines={1} style={[styles.label, { color: ink }]}>
        {label}
      </ThemedText>
      {trailingIcon ? <Icon name={trailingIcon} color={ink} size={18} /> : null}
    </Pressable>
  );
}

/** A round button that is only a picture; the label is what screen readers say. */
export function IconButton({
  icon,
  label,
  onPress,
  kind = 'plain',
  size = 36,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  kind?: 'plain' | 'filled' | 'tinted';
  /** The circle drawn; the area that answers a finger is never under 44. */
  size?: number;
}) {
  const theme = useTheme();
  return (
    <Pressable
      {...RIPPLE}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={Math.max(0, (TOUCH_TARGET - size) / 2)}
      style={[
        styles.icon,
        { width: size, height: size },
        kind === 'filled' && { backgroundColor: theme.backgroundSelected },
        kind === 'tinted' && { backgroundColor: withOpacity(theme.primary, 0.12) },
      ]}>
      <Icon name={icon} color={kind === 'tinted' ? theme.primary : kind === 'filled' ? theme.textSecondary : theme.text} size={kind === 'filled' ? 18 : 22} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    minHeight: 48,
    paddingHorizontal: Spacing.four,
    borderRadius: Radius.pill,
  },
  quiet: { minHeight: TOUCH_TARGET, paddingHorizontal: Spacing.three },
  label: { fontWeight: 600, flexShrink: 1, textAlign: 'center' },
  icon: { alignItems: 'center', justifyContent: 'center', borderRadius: Radius.pill },
  disabled: { opacity: 0.4 },
});
