import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { OptionRow } from '@/components/ui/option-row';
import { FIELD } from '@/components/schedule/field';
import { Radius, Spacing } from '@/constants/theme';
import { classBuildingOptions, searchBuildings } from '@/data/buildings';
import { useTheme } from '@/hooks/use-theme';
import { useWideLayout } from '@/hooks/use-wide-layout';
import { HOVER_FILL } from '@/components/ui/ripple';

type BuildingPickerFieldProps = {
  /** The chosen building's POI id, or '' for none yet. */
  value: string;
  onChange: (buildingId: string) => void;
};

/** The list's height: about six rows, then it scrolls, so the form below stays in reach. */
const LIST_MAX_HEIGHT = 320;

/**
 * Picks the building a class is in, from the buildings actually on the map.
 *
 * This replaced a free-text box that accepted anything typed into it, which is why nothing
 * could route to a class. Expands inline rather than opening its own sheet: the form is often
 * already inside one (the Schedule tab's "+ Add Class"), and sheets within sheets fight over
 * the backdrop.
 */
export function BuildingPickerField({ value, onChange }: BuildingPickerFieldProps) {
  const theme = useTheme();
  // A mouse and keyboard go straight to typing; on a phone that would throw the keyboard over the list.
  const wide = useWideLayout();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const buildings = useMemo(() => classBuildingOptions(), []);
  const selected = buildings.find((building) => building.id === value);

  const matches = useMemo(() => {
    if (!query.trim()) return buildings;
    return searchBuildings(query, buildings.length);
  }, [buildings, query]);

  return (
    <View>
      <Pressable
        {...HOVER_FILL}
        accessibilityRole="button"
        accessibilityLabel="Building"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((wasOpen) => !wasOpen)}
        style={[styles.field, { backgroundColor: theme.card, borderColor: open ? theme.primary : theme.border }]}>
        <ThemedText
          style={styles.fieldText}
          themeColor={selected ? 'text' : 'textSecondary'}
          numberOfLines={1}>
          {selected
            ? `${selected.name}${selected.abbreviation ? ` (${selected.abbreviation})` : ''}`
            : 'Select a building'}
        </ThemedText>
        <Icon name="chevronDown" color={theme.textSecondary} size={18} />
      </Pressable>

      {open ? (
        <View style={[styles.list, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <TextInput
            autoFocus={wide}
            style={[styles.search, { color: theme.text, backgroundColor: theme.backgroundElement }]}
            placeholder="Search buildings"
            placeholderTextColor={theme.textSecondary}
            value={query}
            onChangeText={setQuery}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="off"
            accessibilityLabel="Search buildings"
          />
          <ScrollView
            style={styles.matches}
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            accessibilityLabel="Buildings">
            {matches.map((building) => (
              <OptionRow
                key={building.id}
                label={building.name}
                description={building.description}
                selected={building.id === value}
                onPress={() => {
                  onChange(building.id);
                  setQuery('');
                  setOpen(false);
                }}
              />
            ))}
          </ScrollView>
          {matches.length === 0 ? (
            <ThemedText type="small" themeColor="textSecondary" style={styles.empty}>
              No building by that name. Only buildings on the campus map can be chosen.
            </ThemedText>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { ...FIELD, flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  fieldText: { flex: 1 },
  list: { marginTop: Spacing.two, borderRadius: Radius.card, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  matches: { maxHeight: LIST_MAX_HEIGHT },
  search: {
    margin: Spacing.two,
    marginBottom: Spacing.one,
    borderRadius: Radius.control,
    paddingHorizontal: Spacing.three,
    paddingVertical: 10,
    fontSize: 16,
  },
  empty: { padding: Spacing.three },
});
