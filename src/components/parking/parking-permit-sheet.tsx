import { ParkingPermitOptions } from '@/components/parking/parking-permit-options';
import { BottomSheet } from '@/components/ui/bottom-sheet';

type ParkingPermitSheetProps = {
  visible: boolean;
  onClose: () => void;
};

// Lets the Parking tab change the permit in place, the way the Schedule tab adds a class,
// instead of sending the user off to Settings. Same store either way, so the two stay in sync.
// Picking one closes it: the map behind has already changed color.
export function ParkingPermitSheet({ visible, onClose }: ParkingPermitSheetProps) {
  return (
    <BottomSheet visible={visible} title="Parking permit" onClose={onClose}>
      <ParkingPermitOptions onPick={onClose} />
    </BottomSheet>
  );
}
