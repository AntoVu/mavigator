import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { displayTime } from '@/components/settings/time-format';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { ListGroup } from '@/components/ui/list-group';
import { Page } from '@/components/ui/page';
import { withOpacity } from '@/constants/schedule';
import { Radius, Spacing } from '@/constants/theme';
import { parseMyMavSchedule } from '@/context/mymav-parser';
import { formatDays, useSchedule, type AddClassInput } from '@/context/schedule-context';
import { buildingLabel } from '@/data/buildings';
import { CAMPUS_POIS } from '@/data/campus-pois';
import { useTheme } from '@/hooks/use-theme';
import { useTimeFormat } from '@/state/time-format';
import { showToast } from '@/state/feedback';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const IMPORT_STEPS = [
  'Sign in to MyMav and open Manage Classes.',
  'Stay on View My Classes (change the term if needed), switch from By Class to By Date, and keep List View.',
  'Select everything on the page (press Ctrl+A, or long-press the text and tap Select All), then copy it. Copying from the first day down works too.',
  'Paste it below and tap Read schedule. Check what it found, then add the classes.',
  'By Date doesn’t say when a class ends or its title, so end times are estimated (80 minutes for Tuesday/Thursday classes, 50 otherwise). Fix any that are off with Edit on the Schedule tab.',
];

/** A class already on the schedule: same course, start time and days. */
const sameClass = (a: AddClassInput, b: AddClassInput) =>
  a.courseCode === b.courseCode && a.startTime === b.startTime && formatDays(a.days) === formatDays(b.days);

/**
 * Import MyMav Schedule (US-05): paste the "My Class Schedule" page, check what was read, then add
 * it. Reading is parseMyMavSchedule; anything it can't place is listed with why, to add by hand.
 */
/** "Tuesday", "Tuesday and Thursday", "Monday, Wednesday and Friday". */
function listDays(days: number[]): string {
  const names = days.map((day) => DAY_NAMES[day]);
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

export default function ImportMyMavScreen() {
  const router = useRouter();
  const theme = useTheme();
  const timeFormat = useTimeFormat();
  const { classes: current, addClass } = useSchedule();
  const [text, setText] = useState('');
  const [result, setResult] = useState<ReturnType<typeof parseMyMavSchedule> | null>(null);
  // A week view missing weekdays (e.g. only Thursday copied): its classes get only the days pasted.
  // Often that's the whole schedule (no Friday classes), so it's a gentle note, not a warning.
  const weekdaysPasted = result?.weekDays?.filter((day) => day >= 1 && day <= 5);
  const partialWeek = weekdaysPasted && weekdaysPasted.length < 5 ? listDays(weekdaysPasted) : null;

  const fresh = result ? result.classes.filter((c) => !current.some((existing) => sameClass(existing, c))) : [];

  function handleAdd() {
    // Our own ids (course, days, start): createScheduleClass's come from the clock, and several
    // added in one millisecond would share one. A repeat import is filtered out above, so these stay unique.
    const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    fresh.forEach((c) => addClass({ ...c, id: `mymav-${slug(`${c.courseCode} ${c.days?.join('')} ${c.startTime}`)}` }));
    // Names the days: the Schedule tab lists one day at a time, so a class can be added but not in view.
    showToast(`Added ${fresh.map((c) => `${c.courseCode} (${formatDays(c.days)})`).join(', ')}.`);
    router.back();
  }

  return (
    <Page>
      <Stack.Screen options={{ headerShown: true, title: 'Import from MyMav' }} />
      <ListGroup title="How to copy your schedule" inset={STEP_INSET}>
        {IMPORT_STEPS.map((step, i) => (
          <View key={step} style={styles.step}>
            <View style={[styles.number, { backgroundColor: withOpacity(theme.primary, 0.12) }]}>
              <ThemedText type="smallBold" themeColor="primary">
                {i + 1}
              </ThemedText>
            </View>
            <ThemedText type="small" style={styles.stepText}>
              {step}
            </ThemedText>
          </View>
        ))}
      </ListGroup>

      <View style={styles.paste}>
        <TextInput
          style={[styles.input, { color: theme.text, backgroundColor: theme.card, borderColor: theme.border }]}
          multiline
          // react-native-web defaults autocomplete to on.
          autoComplete="off"
          autoCorrect={false}
          autoCapitalize="none"
          placeholder="Paste your schedule here"
          placeholderTextColor={theme.textSecondary}
          value={text}
          onChangeText={(value) => {
            setText(value);
            setResult(null);
          }}
          accessibilityLabel="Pasted MyMav schedule"
        />
        <View style={styles.buttonRow}>
          {/* Empties the box and its preview, to paste again from scratch. */}
          <Button
            kind="secondary"
            label="Clear"
            accessibilityLabel="Clear the pasted schedule"
            disabled={!text}
            onPress={() => {
              setText('');
              setResult(null);
            }}
          />
          {/* Once it has been read, adding is the button to press. */}
          <Button
            kind={fresh.length > 0 ? 'tinted' : 'primary'}
            label="Read schedule"
            disabled={!text.trim()}
            onPress={() => setResult(parseMyMavSchedule(text, CAMPUS_POIS))}
            style={styles.grow}
          />
        </View>
        {result && result.classes.length === 0 && result.skipped.length === 0 ? (
          <ThemedText type="small" themeColor="danger" accessibilityRole="alert">
            No classes found. Copy the whole schedule page and try again.
          </ThemedText>
        ) : null}
      </View>

      {result?.classes.length ? (
        <ListGroup
          title="Found in your schedule"
          footer={partialWeek ? `This paste covers ${partialWeek} only. If you have classes on other days, copy those days too.` : undefined}>
          {result.classes.map((c) => {
            const already = !fresh.includes(c);
            return (
              <View key={JSON.stringify(c)} style={[styles.found, already && styles.dimmed]}>
                <ThemedText type="label">
                  {c.courseCode}: {c.courseName}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {formatDays(c.days)} · {displayTime(c.startTime, timeFormat)} – {displayTime(c.endTime, timeFormat)} ·{' '}
                  {buildingLabel(c.buildingId)} {c.roomNumber}
                </ThemedText>
                {already ? (
                  <ThemedText type="small" themeColor="textSecondary">
                    Already on your schedule
                  </ThemedText>
                ) : null}
              </View>
            );
          })}
        </ListGroup>
      ) : null}

      {result && result.skipped.length > 0 ? (
        <ListGroup title="Not imported" footer="Add these yourself with + on the Schedule tab.">
          {result.skipped.map((s) => (
            <View key={s.courseCode + s.reason} style={styles.found}>
              <ThemedText type="label">{s.courseCode}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {s.reason}
              </ThemedText>
            </View>
          ))}
        </ListGroup>
      ) : null}

      {fresh.length > 0 ? <Button label={`Add ${fresh.length} class${fresh.length === 1 ? '' : 'es'}`} onPress={handleAdd} /> : null}
    </Page>
  );
}

const STEP_INSET = Spacing.three + 28 + Spacing.three - 4;

const styles = StyleSheet.create({
  step: { flexDirection: 'row', gap: Spacing.three - 4, padding: Spacing.three },
  number: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  stepText: { flex: 1, paddingTop: Spacing.one },
  paste: { gap: Spacing.two + 4 },
  input: {
    borderRadius: Radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.three,
    // 16 px, so iPhone Safari doesn't zoom the page when the box is tapped.
    fontSize: 16,
    minHeight: 140,
    textAlignVertical: 'top',
  },
  buttonRow: { flexDirection: 'row', gap: Spacing.two },
  grow: { flex: 1 },
  found: { paddingHorizontal: Spacing.three, paddingVertical: Spacing.three - 4, gap: Spacing.half },
  dimmed: { opacity: 0.5 },
});
