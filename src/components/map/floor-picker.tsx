import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { overlaySurface } from '@/components/map/map-legend';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { HOVER_FILL } from '@/components/ui/ripple';

type FloorPickerProps = {
  /** Bottom to top, as buildingLevels returns them. */
  levels: string[];
  selected: string;
  onSelect: (level: string) => void;
  /** Where it sits; by default the top right corner. */
  style?: StyleProp<ViewStyle>;
};

/**
 * A column of floor buttons floating at the map's right edge, top floor first like an elevator
 * panel. Place it inside a positioned parent over the map.
 */
export function FloorPicker({ levels, selected, onSelect, style }: FloorPickerProps) {
  const theme = useTheme();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel="Floor"
      style={[styles.column, overlaySurface(theme), style]}>
      {[...levels].reverse().map((level) => {
        const isSelected = level === selected;
        return (
          <Pressable
            {...HOVER_FILL}
            key={level}
            accessibilityRole="radio"
            accessibilityLabel={level === 'B' ? 'Basement' : `Floor ${level}`}
            aria-checked={isSelected}
            onPress={() => onSelect(level)}
            hitSlop={{ left: 6, right: 6 }}
            style={[styles.button, isSelected && { backgroundColor: theme.primary }]}>
            <ThemedText type="smallBold" style={isSelected ? { color: theme.onPrimary } : undefined}>
              {level}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  column: {
    position: 'absolute',
    top: Spacing.two,
    right: Spacing.two,
    borderRadius: 22,
    padding: 3,
    gap: 2,
  },
  button: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
});
