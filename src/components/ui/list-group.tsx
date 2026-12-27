import { Children, isValidElement, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * Rows that belong together, as one card with hairlines between them (Settings, the pickers), instead of a stack
 * of separate boxes. `title` names the group above it; `footer` explains it below.
 */
export function ListGroup({ title, footer, inset = Spacing.three, children }: {
  title?: string;
  footer?: string;
  /** Where the hairlines start: at the text, past any icon. */
  inset?: number;
  children: ReactNode;
}) {
  const theme = useTheme();
  const rows = Children.toArray(children);
  return (
    <View style={styles.group}>
      {title ? (
        <ThemedText type="smallBold" themeColor="textSecondary" accessibilityRole="header" style={styles.title}>
          {title}
        </ThemedText>
      ) : null}
      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        {rows.map((row, index) => (
          <View key={isValidElement(row) ? row.key : index}>
            {index > 0 ? <View style={[styles.divider, { marginLeft: inset, backgroundColor: theme.border }]} /> : null}
            {row}
          </View>
        ))}
      </View>
      {footer ? (
        <ThemedText type="small" themeColor="textSecondary" style={styles.footer}>
          {footer}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: Spacing.two },
  title: { paddingHorizontal: Spacing.three },
  card: { borderRadius: Radius.card, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  divider: { height: StyleSheet.hairlineWidth },
  footer: { paddingHorizontal: Spacing.three },
});
