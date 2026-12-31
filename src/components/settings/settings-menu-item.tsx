import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon, type IconName } from '@/components/ui/icon';
import { HOVER_FILL } from '@/components/ui/ripple';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Where a row's words start when it has an icon: what ListGroup's hairlines line up with. */
export const ICON_ROW_INSET = Spacing.three + 22 + Spacing.three - 4;

type SettingsMenuItemProps = {
  label: string;
  icon?: IconName;
  onPress: () => void;
  /** Red text, for a row that deletes something. */
  danger?: boolean;
  /** The current choice, shown in gray before the chevron (e.g. the parking pass). */
  value?: string;
};

/** A row that opens something. Goes in a ListGroup. */
export function SettingsMenuItem({ label, icon, onPress, danger, value }: SettingsMenuItemProps) {
  const theme = useTheme();
  return (
    <Pressable {...HOVER_FILL} accessibilityRole="button" accessibilityLabel={value ? `${label}: ${value}` : label} onPress={onPress} style={styles.row}>
      {icon ? <Icon name={icon} color={danger ? theme.danger : theme.textSecondary} size={22} /> : null}
      <ThemedText type="label" style={styles.label} themeColor={danger ? 'danger' : 'text'}>
        {label}
      </ThemedText>
      {value ? (
        <ThemedText themeColor="textSecondary" numberOfLines={1} style={styles.value}>
          {value}
        </ThemedText>
      ) : null}
      {danger ? null : <Icon name="chevronRight" color={theme.textSecondary} size={18} />}
    </Pressable>
  );
}

/** A setting with few enough choices to show them all: they sit in the row (under the name on a phone). */
export function SettingsChoice({ label, icon, stacked, children }: { label: string; icon: IconName; stacked: boolean; children: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={[styles.row, stacked && styles.stacked]}>
      <View style={[styles.name, !stacked && styles.grow]}>
        <Icon name={icon} color={theme.textSecondary} size={22} />
        <ThemedText type="label">{label}</ThemedText>
      </View>
      {children}
    </View>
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
  stacked: { flexDirection: 'column', alignItems: 'stretch' },
  name: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three - 4 },
  grow: { flex: 1 },
  label: { flexGrow: 1 },
  value: { flexShrink: 1 },
});
