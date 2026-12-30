import { useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { useCategoryColors } from '@/components/map/poi-marker';
import { Icon, type IconName } from '@/components/ui/icon';
import { PopIn } from '@/components/ui/pop-in';
import { POI_CATEGORY_LABELS, POI_CATEGORY_ORDER } from '@/constants/poi-categories';
import { ROUTE_COLORS } from '@/constants/routing';
import { CAMPUS_POIS } from '@/data/campus-pois';
import { CLOSURES } from '@/data/closures';
import { useTheme } from '@/hooks/use-theme';
import { useEscape } from '@/hooks/use-escape';
import { Fonts, Radius, Spacing, TOUCH_TARGET } from '@/constants/theme';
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
    boxShadow: '0 1px 2px rgba(0, 0, 0, 0.06), 0 6px 20px rgba(0, 0, 0, 0.12)',
  };
}

/** Legend shared by the Map and Parking tabs: a "Legend" pill that opens into the list on tap. */
export function LegendBox({ children }: { children: ReactNode }) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  useEscape(open, () => setOpen(false));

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
          <View style={styles.panelHead}>
            <Text style={[styles.panelTitle, { color: theme.text }]}>Legend</Text>
            <Icon name="close" color={theme.textSecondary} size={16} />
          </View>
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
      <Icon name="legend" color={theme.textSecondary} size={18} />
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
        <Icon name={icon} color={color} size={16} />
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
      {CLOSURES.length > 0 ? <LegendRow color={ROUTE_COLORS.closed} dashed label="Closed for construction" /> : null}
    </LegendBox>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.two,
    minHeight: TOUCH_TARGET,
    paddingLeft: Spacing.three - 2,
    paddingRight: Spacing.three,
    borderRadius: Radius.pill,
  },
  chipLabel: { fontFamily: Fonts.sans, fontSize: 14, fontWeight: '600' },
  panel: { alignSelf: 'flex-start', gap: Spacing.two + 4, padding: Spacing.three, borderRadius: Radius.panel },
  panelHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.four },
  panelTitle: { fontFamily: Fonts.sans, fontSize: 14, fontWeight: '600' },
  list: { gap: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  swatch: { width: 12, height: 12, borderRadius: 4, marginHorizontal: 2 },
  label: { fontFamily: Fonts.sans, fontSize: 14, lineHeight: 18, flexShrink: 1 },
});
