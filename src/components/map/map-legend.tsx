import { Children, isValidElement, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { useCategoryColors } from '@/components/map/poi-marker';
import { Icon, type IconName } from '@/components/ui/icon';
import { PopIn } from '@/components/ui/pop-in';
import { POI_CATEGORY_LABELS, POI_CATEGORY_ORDER } from '@/constants/poi-categories';
import { CAMPUS_POIS } from '@/data/campus-pois';
import { useTheme } from '@/hooks/use-theme';
import { HOVER_FILL } from '@/components/ui/ripple';

// Only the categories the map actually draws: a swatch for a kind of building nobody has
// labeled yet would explain nothing.
const CATEGORIES_ON_MAP = POI_CATEGORY_ORDER.filter((category) =>
  CAMPUS_POIS.some((poi) => poi.category === category)
);

// Lifts map overlays above the native tab bar, which floats over the screen (the web one doesn't).
export const MAP_OVERLAY_BOTTOM = Platform.OS === 'web' ? 0 : 85;

/** The look shared by everything that floats over the map: near-opaque surface, soft shadow. */
export function overlaySurface(theme: { surface: string; border: string }) {
  return {
    backgroundColor: theme.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.border,
    boxShadow: '0 1px 2px rgba(0, 0, 0, 0.08), 0 4px 16px rgba(0, 0, 0, 0.12)',
  };
}

/** Legend shared by the Map and Parking tabs: a "Legend" pill that opens into the list on tap. */
export function LegendBox({ children }: { children: ReactNode }) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);

  // The collapsed chip previews the swatch colors.
  const colors = Children.toArray(children).flatMap((child) =>
    isValidElement<{ color?: string }>(child) && child.props.color ? [child.props.color] : []
  );
  const toggle = () => setOpen((current) => !current);
  if (open) {
    // Grows out of the chip's corner (bottom left).
    return (
      <PopIn origin="left bottom">
        <Pressable
          {...HOVER_FILL}
          accessibilityRole="button"
          accessibilityState={{ expanded: true }}
          accessibilityLabel="Hide legend"
          onPress={toggle}
          style={[styles.panel, overlaySurface(theme)]}>
          <Text style={[styles.panelTitle, { color: theme.textSecondary }]}>Legend</Text>
          <View style={styles.list}>{children}</View>
        </Pressable>
      </PopIn>
    );
  }
  return (
    <Pressable
      {...HOVER_FILL}
      accessibilityRole="button"
      accessibilityState={{ expanded: false }}
      accessibilityLabel="Show legend"
      onPress={toggle}
      style={[styles.chip, overlaySurface(theme)]}>
      <View style={styles.dots}>
        {[...new Set(colors)].map((color, index) => (
          <View
            key={color}
            style={[
              styles.dot,
              { backgroundColor: color, borderColor: theme.backgroundElement },
              index > 0 && styles.dotOverlap,
            ]}
          />
        ))}
      </View>
      <Text style={[styles.chipLabel, { color: theme.text }]}>Legend</Text>
    </Pressable>
  );
}

/** One legend line: an icon in the color when the kind has one, else a plain swatch. */
export function LegendRow({ color, label, icon, dashed }: { color: string; label: string; icon?: IconName; dashed?: boolean }) {
  const theme = useTheme();

  return (
    <View style={styles.row}>
      {icon ? (
        <Icon name={icon} color={color} size={14} />
      ) : (
        <View
          style={[
            styles.swatch,
            dashed
              ? { borderWidth: 1.5, borderStyle: 'dashed', borderColor: color, backgroundColor: `${color}26` }
              : { backgroundColor: color },
          ]}
        />
      )}
      <Text style={[styles.label, { color: theme.text }]}>{label}</Text>
    </View>
  );
}

export function MapLegend() {
  const theme = useTheme();
  const categoryColors = useCategoryColors();

  return (
    <LegendBox>
      {CATEGORIES_ON_MAP.map((category) => (
        <LegendRow
          key={category}
          color={categoryColors[category]}
          label={POI_CATEGORY_LABELS[category]}
          icon={category}
        />
      ))}
      <LegendRow color={theme.textSecondary} label="Parking lot / garage" />
    </LegendBox>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 8,
    paddingLeft: 10,
    paddingRight: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  dots: {
    flexDirection: 'row',
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
  },
  dotOverlap: {
    marginLeft: -4,
  },
  chipLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  panel: {
    alignSelf: 'flex-start',
    gap: 8,
    padding: 12,
    borderRadius: 16,
  },
  panelTitle: {
    fontSize: 12,
    fontWeight: '600',
  },
  list: {
    gap: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  swatch: {
    width: 9,
    height: 9,
    borderRadius: 5,
    marginHorizontal: 2.5,
  },
  label: {
    fontSize: 12,
  },
});
