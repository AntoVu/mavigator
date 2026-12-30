import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon, type IconName } from '@/components/ui/icon';
import { EASE_CHANGE } from '@/components/ui/ripple';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Two to four choices side by side, one always on: the thumb slides to the one picked. */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  style,
}: {
  /** What is being chosen, for screen readers: "Travel by". */
  label: string;
  options: readonly { value: T; label: string; icon?: IconName; accessibilityLabel?: string }[];
  value: T;
  onChange: (value: T) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  const index = options.findIndex((option) => option.value === value);
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[styles.track, { backgroundColor: theme.backgroundSelected }, style]}>
      <View style={styles.thumbArea} pointerEvents="none">
        <View
          {...EASE_CHANGE}
          style={[
            styles.thumb,
            { width: `${100 / options.length}%`, backgroundColor: theme.thumb, transform: [{ translateX: `${index * 100}%` }] },
          ]}
        />
      </View>
      {options.map((option) => {
        const on = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={option.accessibilityLabel ?? option.label}
            aria-checked={on}
            hitSlop={{ top: 4, bottom: 4 }}
            onPress={() => onChange(option.value)}
            style={styles.segment}>
            {option.icon ? <Icon name={option.icon} color={on ? theme.text : theme.textSecondary} size={18} /> : null}
            {/* One weight either way, so the words don't shift as the choice changes. */}
            <ThemedText type="smallBold" themeColor={on ? 'text' : 'textSecondary'} numberOfLines={1} style={styles.word}>
              {option.label}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const PAD = 3;

const styles = StyleSheet.create({
  word: { flexShrink: 0 },
  track: { flexDirection: 'row', borderRadius: Radius.pill, padding: PAD },
  thumbArea: { position: 'absolute', top: PAD, bottom: PAD, left: PAD, right: PAD },
  thumb: { height: '100%', borderRadius: Radius.pill, boxShadow: '0 1px 3px rgba(0, 0, 0, 0.16)' },
  segment: {
    flexGrow: 1,
    flexBasis: 0,
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: Spacing.two,
    borderRadius: Radius.pill,
  },
});
