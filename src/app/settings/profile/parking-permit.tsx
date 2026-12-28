import { Stack } from 'expo-router';

import { ParkingPermitOptions } from '@/components/parking/parking-permit-options';
import { Page } from '@/components/ui/page';

export default function ParkingPermitScreen() {
  return (
    <Page>
      <Stack.Screen options={{ headerShown: true, title: 'Parking permit' }} />
      <ParkingPermitOptions />
    </Page>
  );
}
