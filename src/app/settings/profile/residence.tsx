import { Stack } from 'expo-router';

import { ListGroup } from '@/components/ui/list-group';
import { OptionRow } from '@/components/ui/option-row';
import { Page } from '@/components/ui/page';
import { CAMPUS_POIS } from '@/data/campus-pois';
import { startPointOptions } from '@/routing/start-point';
import { homeStore, useHome } from '@/state/home';
import { setStartPoint } from '@/state/start-point';

// The residence halls and apartments, grouped, as the start-point picker lists them.
const HOME_GROUPS = ['Residence Halls', 'Apartments'];
const HOMES = startPointOptions(CAMPUS_POIS, []).filter((option) => HOME_GROUPS.includes(option.group));

/** On-campus residence (US-04): where you live, saved and used as your start point. */
export default function ResidenceScreen() {
  const home = useHome();

  return (
    <Page>
      <Stack.Screen options={{ headerShown: true, title: 'On-campus residence' }} />
      <ListGroup footer="Routes start from home until you pick somewhere else.">
        <OptionRow label="None" selected={!home} onPress={() => homeStore.set(null)} />
      </ListGroup>
      {HOME_GROUPS.map((group) => (
        <ListGroup key={group} title={group}>
          {HOMES.filter((option) => option.group === group).map((option) => (
            <OptionRow
              key={option.key}
              label={option.label}
              selected={option.startPoint.kind === 'building' && option.startPoint.poiId === home}
              onPress={() => {
                if (option.startPoint.kind !== 'building') return;
                homeStore.set(option.startPoint.poiId);
                setStartPoint(option.startPoint);
              }}
            />
          ))}
        </ListGroup>
      ))}
    </Page>
  );
}
