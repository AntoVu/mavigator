import type { ReactNode } from 'react';
import { StyleSheet, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** The box every form control sits in: a text field, the time pickers, the building picker. 16 px text, so iPhone Safari doesn't zoom. */
export const FIELD = {
  minHeight: 48,
  borderRadius: Radius.control,
  borderWidth: StyleSheet.hairlineWidth,
  paddingHorizontal: Spacing.three - 2,
  paddingVertical: Spacing.two + 2,
} as const;

/** A form control under its name. */
export function Field({ label, style, children }: { label: string; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  return (
    <View style={[styles.field, style]}>
      <ThemedText type="smallBold" themeColor="textSecondary">
        {label}
      </ThemedText>
      {children}
    </View>
  );
}

export function TextField(props: TextInputProps) {
  const theme = useTheme();
  return (
    <TextInput
      // Off everywhere: iOS offers contact names to any field labeled "Name".
      autoComplete="off"
      placeholderTextColor={theme.textSecondary}
      {...props}
      style={[FIELD, styles.input, { color: theme.text, backgroundColor: theme.card, borderColor: theme.border }]}
    />
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  input: { fontSize: 16 },
});
