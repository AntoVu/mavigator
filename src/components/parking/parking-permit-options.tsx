import { StyleSheet, View } from 'react-native';

import { ListGroup } from '@/components/ui/list-group';
import { OptionRow } from '@/components/ui/option-row';
import {
  NO_PERMIT,
  PARKING_DISCLAIMER,
  PARKING_PERMIT_DESCRIPTIONS,
  PARKING_PERMIT_GROUPS,
} from '@/constants/parking-permits';
import { Spacing } from '@/constants/theme';
import { parkingPermitStore, useSelectedParkingPermit } from '@/state/parking-permit';

// The permit list, grouped by pass type and bound straight to parkingPermitStore. Shown both in
// Settings > Your Profile > Parking permit and in the Parking tab's sheet; because both
// render this, a pick in one place is already the pick in the other.
export function ParkingPermitOptions({ onPick }: { onPick?: () => void }) {
  const selectedPermit = useSelectedParkingPermit();
  const last = PARKING_PERMIT_GROUPS.length - 1;
  const pick = (permit: typeof selectedPermit) => {
    parkingPermitStore.set(permit);
    onPick?.();
  };

  return (
    <View style={styles.groups}>
      <ListGroup footer="The map colors each lot by whether your permit lets you park there.">
        <OptionRow label={NO_PERMIT} selected={selectedPermit === NO_PERMIT} onPress={() => pick(NO_PERMIT)} />
      </ListGroup>
      {PARKING_PERMIT_GROUPS.map((group, index) => (
        <ListGroup key={group.title} title={group.title} footer={index === last ? PARKING_DISCLAIMER : undefined}>
          {group.permits.map((permit) => (
            <OptionRow
              key={permit}
              label={permit}
              description={PARKING_PERMIT_DESCRIPTIONS[permit]}
              selected={selectedPermit === permit}
              onPress={() => pick(permit)}
            />
          ))}
        </ListGroup>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ groups: { gap: Spacing.four } });
