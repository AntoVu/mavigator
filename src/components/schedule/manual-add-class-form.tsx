import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { BuildingPickerField } from '@/components/schedule/building-picker-field';
import { DayPicker } from '@/components/schedule/day-picker';
import { TimePickerField } from '@/components/settings/time-picker-field';
import { ThemedText } from '@/components/themed-text';
import { Field, TextField } from '@/components/schedule/field';
import { confirmAction } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Spacing } from '@/constants/theme';
import {
  findOverlap,
  useSchedule,
  validateClassInput,
  WEEKDAY_NAMES,
  type AddClassInput,
} from '@/context/schedule-context';
import { findBuilding } from '@/data/buildings';
import type { ScheduleClass } from '@/types/schedule';
import { getCampusGraph, hasIndoorData, indoorBuilding, loadIndoor } from '@/routing/campus-graph';
import { unmappedFloorOf } from '@/routing/floors';
import { findRoomNode } from '@/routing/rooms';

const PROBLEM_MESSAGES = {
  missingFields: 'Please fill in all fields.',
  noDays: 'Pick the days the class meets.',
  unknownBuilding: 'Pick a building from the list so the app can route you to it.',
  endsBeforeItStarts: 'The end time needs to be after the start time.',
} as const;

/**
 * Asks before adding a class that looks wrong but might not be: one that overlaps another on the
 * same day, or a room the building's indoor map doesn't have (a typo, or a room not traced yet).
 */
async function confirmUnusual(input: AddClassInput, existing: Parameters<typeof findOverlap>[0]) {
  const overlap = findOverlap(existing, input);
  if (
    overlap &&
    !(await confirmAction(
      'Classes overlap',
      `This overlaps ${overlap.scheduleClass.courseCode} on ${WEEKDAY_NAMES[overlap.day]}. Add it anyway?`,
      'Add'
    ))
  ) {
    return false;
  }

  const building = findBuilding(input.buildingId);
  const room = input.roomNumber.trim();
  // Offline, the building's map can't load: add the class without checking the room.
  const loaded = building && hasIndoorData(building.id) && (await loadIndoor(building.id).then(() => true, () => false));
  const unknownRoom =
    building &&
    loaded &&
    !findRoomNode(getCampusGraph(), building.id, room) &&
    !unmappedFloorOf(indoorBuilding(building.id)?.plans, room);
  return (
    !unknownRoom ||
    confirmAction(
      'Room not found',
      `Room ${room} isn't on the ${building.name} map. The route will lead to the building instead. Add it anyway?`,
      'Add'
    )
  );
}

export type ManualAddClassFormProps = {
  /** A class to change instead of adding a new one: the form starts filled in and saves over it. */
  editing?: ScheduleClass;
  onSuccess?: () => void;
  onCancel?: () => void;
  showCancelButton?: boolean;
};

export function ManualAddClassForm({
  editing,
  onSuccess,
  onCancel,
  showCancelButton = false,
}: ManualAddClassFormProps) {
  const { addClass, updateClass, classes } = useSchedule();

  const [courseName, setCourseName] = useState(editing?.courseName ?? '');
  const [courseCode, setCourseCode] = useState(editing?.courseCode ?? '');
  const [buildingId, setBuildingId] = useState(editing?.buildingId ?? '');
  const [roomNumber, setRoomNumber] = useState(editing?.roomNumber ?? '');
  const [startTime, setStartTime] = useState(editing?.startTime ?? '');
  const [endTime, setEndTime] = useState(editing?.endTime ?? '');
  const [days, setDays] = useState<number[]>(editing?.days ?? []);
  const [problem, setProblem] = useState<ReturnType<typeof validateClassInput>>(null);
  const submitLabel = editing ? 'Save Changes' : 'Add Class';

  // The overlap check is awaited, so a quick second tap would otherwise add the class twice.
  const submitting = useRef(false);
  async function handleSubmit() {
    if (submitting.current) return;
    submitting.current = true;
    try {
      await submit();
    } finally {
      submitting.current = false;
    }
  }

  async function submit() {
    const input = { courseName, courseCode, buildingId, roomNumber, startTime, endTime, days };
    const wrong = validateClassInput(input, (id) => findBuilding(id) !== undefined);
    setProblem(wrong);
    if (wrong) return;
    // A class never overlaps itself.
    const others = editing ? classes.filter((item) => item.id !== editing.id) : classes;
    if (!(await confirmUnusual(input, others))) return;

    if (editing) {
      updateClass(editing.id, input);
      onSuccess?.();
      return;
    }
    addClass(input);

    setCourseName('');
    setCourseCode('');
    setBuildingId('');
    setRoomNumber('');
    setStartTime('');
    setEndTime('');
    setDays([]);

    onSuccess?.();
  }

  return (
    <View style={styles.form}>
      <Field label="Class name">
        <TextField placeholder="Operating Systems" value={courseName} onChangeText={setCourseName} accessibilityLabel="Class Name" />
      </Field>
      <Field label="Class code">
        <TextField
          placeholder="CSE 3320"
          value={courseCode}
          onChangeText={setCourseCode}
          autoCapitalize="characters"
          autoCorrect={false}
          accessibilityLabel="Class Code"
        />
      </Field>
      <Field label="Building">
        <BuildingPickerField value={buildingId} onChange={setBuildingId} />
      </Field>
      <Field label="Room">
        <TextField
          placeholder="129"
          value={roomNumber}
          onChangeText={setRoomNumber}
          autoCapitalize="characters"
          autoCorrect={false}
          accessibilityLabel="Room Number"
        />
      </Field>
      <Field label="Days">
        <DayPicker
          label="Days"
          selected={days}
          onToggle={(day) =>
            setDays((current) => (current.includes(day) ? current.filter((d) => d !== day) : [...current, day]))
          }
        />
      </Field>
      <View style={styles.pair}>
        <Field label="Starts" style={styles.half}>
          <TimePickerField label="Start Time" value={startTime} onChange={setStartTime} placeholder="10:00 AM" />
        </Field>
        <Field label="Ends" style={styles.half}>
          <TimePickerField
            label="End Time"
            value={endTime}
            onChange={setEndTime}
            placeholder="10:50 AM"
            defaultTime={startTime || undefined}
          />
        </Field>
      </View>

      {/* What is missing, by the button that was just pressed; it goes once the form is sent again. */}
      {problem ? (
        <ThemedText type="small" themeColor="danger" accessibilityRole="alert" style={styles.problem}>
          {PROBLEM_MESSAGES[problem]}
        </ThemedText>
      ) : null}

      <View style={styles.pair}>
        {showCancelButton && onCancel ? <Button kind="secondary" label="Cancel" onPress={onCancel} style={styles.half} /> : null}
        <Button label={submitLabel} onPress={() => void handleSubmit()} style={styles.half} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { width: '100%', gap: Spacing.three },
  pair: { flexDirection: 'row', gap: Spacing.three - 4 },
  half: { flexGrow: 1, flexBasis: 0, minWidth: 0 },
  problem: { textAlign: 'center' },
});
