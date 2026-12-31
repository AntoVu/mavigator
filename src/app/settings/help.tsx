import { Stack, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Icon, type IconName } from '@/components/ui/icon';
import { ListGroup } from '@/components/ui/list-group';
import { Page } from '@/components/ui/page';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useWideLayout } from '@/hooks/use-wide-layout';
import { replayOnboarding } from '@/state/onboarding';

type HelpLine = { icon: IconName; title: string; text: string };

const SECTIONS: { title: string; lines: HelpLine[] }[] = [
  {
    title: 'Map',
    lines: [
      { icon: 'search', title: 'Search', text: 'A building by name, code or nickname (Nedderman Hall, NH, Planetarium), or a room like NH 340. Tap the empty search box to find the nearest restroom, vending machine or study space.' },
      { icon: 'academic', title: 'Look inside', text: 'Tap a building, then Inside, to see each floor. Tap a room to go there. Swipe the card down or tap the map to close it.' },
      { icon: 'misc', title: 'Drop a pin', text: 'Press and hold the map. Routes then start from the pin.' },
      { icon: 'locate', title: 'Find yourself', text: 'The arrow button brings the map back to where you are.' },
    ],
  },
  {
    title: 'Routes',
    lines: [
      { icon: 'chevronUpDown', title: 'Change the start', text: 'Tap "From" at the top: your location, home, a building, a lot or a pin.' },
      { icon: 'walk', title: 'Walk or bike', text: 'Changes the time. Avoid crowds goes around busy areas at busy times.' },
      { icon: 'door', title: 'Go inside', text: 'Shows the walk to the room, floor by floor.' },
    ],
  },
  {
    title: 'Schedule',
    lines: [
      { icon: 'plus', title: 'Add classes', text: 'One at a time with +, or all at once with Import from MyMav.' },
      { icon: 'calendar', title: 'Go to a class', text: 'Tap it to see the walk there. Edit lets you change or remove classes.' },
    ],
  },
  {
    title: 'Parking',
    lines: [
      { icon: 'car', title: 'Pick your permit', text: 'Red lots are not open to it right now. Blue, green and yellow ones are, by how full they usually are: plenty of space, some, likely full.' },
      { icon: 'info', title: 'Check a lot', text: 'Tap a lot to see if your permit works there, or a building to plan parking for it. Always check the signs: rules can change.' },
    ],
  },
  {
    title: 'Something wrong?',
    lines: [{ icon: 'flag', title: 'Report it', text: 'Open the building and tap Report. No account needed.' }],
  },
];

const KEYS: HelpLine = {
  icon: 'code',
  title: 'Keyboard',
  text: '/ jumps to the search, the arrow keys and Enter pick a result, and Esc closes whatever is open.',
};

/** Settings > How to use Mavigator: every gesture and feature in one place, and the welcome and tips again. */
export default function HelpScreen() {
  const router = useRouter();
  const wide = useWideLayout();

  return (
    <Page>
      <Stack.Screen options={{ headerShown: true, title: 'How to use Mavigator' }} />
      {SECTIONS.map((section, index) => (
        <ListGroup key={section.title} title={section.title} inset={TEXT_INSET}>
          {(wide && index === 0 ? [...section.lines, KEYS] : section.lines).map((line) => (
            <Line key={line.title} {...line} />
          ))}
        </ListGroup>
      ))}
      <Button
        kind="tinted"
        label="Show the welcome and tips again"
        onPress={() => {
          replayOnboarding();
          router.navigate('/map');
        }}
        style={styles.replay}
      />
    </Page>
  );
}

function Line({ icon, title, text }: HelpLine) {
  const theme = useTheme();
  return (
    <View style={styles.line}>
      <Icon name={icon} color={theme.primary} size={22} />
      <View style={styles.words}>
        <ThemedText type="label">{title}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {text}
        </ThemedText>
      </View>
    </View>
  );
}

const TEXT_INSET = Spacing.three + 22 + Spacing.three;

const styles = StyleSheet.create({
  line: { flexDirection: 'row', gap: Spacing.three, padding: Spacing.three },
  words: { flex: 1, gap: Spacing.half },
  replay: { alignSelf: 'center' },
});
