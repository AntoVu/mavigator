import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { TextField } from '@/components/schedule/field';
import { ThemedText } from '@/components/themed-text';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { ListGroup } from '@/components/ui/list-group';
import { OptionRow } from '@/components/ui/option-row';
import { Spacing } from '@/constants/theme';
import { CAMPUS_LOTS } from '@/data/campus-lots';
import { CAMPUS_POIS } from '@/data/campus-pois';
import { useWideLayout } from '@/hooks/use-wide-layout';
import { filterStartPointOptions, startPointOptions, type StartPoint } from '@/routing/start-point';
import { useHome } from '@/state/home';
import { setStartPoint, useStartPoint } from '@/state/start-point';
import { useLocationPermission, useUserLocation } from '@/state/user-location';

type StartPointSheetProps = {
  visible: boolean;
  onClose: () => void;
};

/** Whether two stored start points mean the same place. */
function isSameStartPoint(a: StartPoint | null, b: StartPoint): boolean {
  if (!a || a.kind !== b.kind) return false;
  if (a.kind === 'building' && b.kind === 'building') return a.poiId === b.poiId;
  if (a.kind === 'lot' && b.kind === 'lot') return a.lotId === b.lotId;
  // Current location and a dropped pin are each a single choice.
  return a.kind !== 'building' && a.kind !== 'lot';
}

/**
 * Picks where a route starts (US-04). Pull-up sheet rather than a pushed screen, matching
 * "+ Add Class" and the parking permit picker.
 */
export function StartPointSheet({ visible, onClose }: StartPointSheetProps) {
  const selected = useStartPoint();
  const userLocation = useUserLocation();
  const permission = useLocationPermission();

  const wide = useWideLayout();
  const [query, setQuery] = useState('');
  const home = useHome();
  const allOptions = useMemo(() => startPointOptions(CAMPUS_POIS, CAMPUS_LOTS, home), [home]);
  const options = filterStartPointOptions(allOptions, query);
  // Closing clears the search, so the sheet opens to the full list next time.
  const close = () => {
    setQuery('');
    onClose();
  };

  // Say why Current Location will not work, rather than letting it silently pick nothing.
  const locationNote =
    userLocation?.source === 'pinned'
      ? 'Using the pin you dropped on the map'
      : permission === 'denied'
        ? 'Location permission is off; long-press the map to drop a pin instead'
        : permission === 'unavailable'
          ? 'Location is unavailable here; long-press the map to drop a pin instead'
          : userLocation
            ? undefined
            : 'Waiting for a location fix';

  const groups = [...new Set(options.map((option) => option.group))];

  return (
    <BottomSheet visible={visible} title="Start from" onClose={close}>
      <View style={styles.content}>
        <TextField
          placeholder="Search buildings and lots"
          value={query}
          onChangeText={setQuery}
          // On a phone the keyboard would cover the list, whose first rows are the likely picks.
          autoFocus={wide}
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel="Search buildings and lots"
        />
        {groups.map((group) => (
          <ListGroup key={group} title={group}>
            {options
              .filter((option) => option.group === group)
              .map((option) => (
                <OptionRow
                  key={option.key}
                  icon={option.key === 'current' ? 'locate' : undefined}
                  label={option.label}
                  description={option.key === 'current' ? locationNote : undefined}
                  selected={isSameStartPoint(selected, option.startPoint)}
                  onPress={() => {
                    setStartPoint(option.startPoint);
                    close();
                  }}
                />
              ))}
          </ListGroup>
        ))}
        {options.length === 0 ? (
          <ThemedText themeColor="textSecondary" style={styles.nothing}>
            No building or lot by that name.
          </ThemedText>
        ) : null}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: { gap: Spacing.four },
  nothing: { textAlign: 'center' },
});
