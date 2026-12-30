import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AddClassSheet } from '@/components/schedule/add-class-sheet';
import { ClassListItem } from '@/components/schedule/class-list-item';
import { DayPicker } from '@/components/schedule/day-picker';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { WeekView } from '@/components/schedule/week-view';
import { Button, IconButton } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { withOpacity } from '@/constants/schedule';
import { Spacing } from '@/constants/theme';
import { meetsOn, useSchedule, WEEKDAY_NAMES } from '@/context/schedule-context';
import { useHasHydrated } from '@/hooks/use-has-hydrated';
import { useTheme } from '@/hooks/use-theme';
import { CONTENT_MAX_WIDTH, useWideLayout } from '@/hooks/use-wide-layout';
import type { ScheduleClass } from '@/types/schedule';
import { showToast } from '@/state/feedback';

export default function ScheduleScreen() {
  const router = useRouter();
  const theme = useTheme();
  const wide = useWideLayout();
  const { classes, addClass, removeClass, currentTime } = useSchedule();
  const hasHydrated = useHasHydrated();
  const [pickedDay, setPickedDay] = useState<number | null>(null);
  // Defaults to today. The static build can't know the reader's day, so until hydration no day is
  // picked and every class shows (see useHasHydrated).
  const today = hasHydrated ? currentTime.getDay() : null;
  const day = pickedDay ?? today;
  // Statuses (in progress, upcoming, done) are about today; another day's list shows plain cards.
  const shown = classes
    .filter((item) => day === null || meetsOn(item, day))
    .map((item) => (day === today ? item : { ...item, status: 'normal' as const, startsInMinutes: undefined }));
  const [isAddSheetVisible, setIsAddSheetVisible] = useState(false);
  // Edit mode: tapping a card selects it; Change edits the one selected, Delete removes them all.
  const [isEditing, setIsEditing] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const selected = selectedIds.filter((id) => classes.some((item) => item.id === id));
  const [changing, setChanging] = useState<ScheduleClass | undefined>();

  const handlePressClass = (scheduleClass: ScheduleClass) => {
    if (!isEditing) {
      router.push({ pathname: '/schedule/route/[classId]', params: { classId: scheduleClass.id } });
      return;
    }
    setSelectedIds((current) =>
      current.includes(scheduleClass.id)
        ? current.filter((id) => id !== scheduleClass.id)
        : [...current, scheduleClass.id]
    );
  };

  const finishEditing = () => {
    setIsEditing(false);
    setSelectedIds([]);
  };

  // Gone at once, with a way back, instead of a question first.
  const deleteSelected = () => {
    const removed = classes.filter((item) => selected.includes(item.id));
    selected.forEach(removeClass);
    finishEditing();
    showToast(removed.length === 1 ? `Removed ${removed[0].courseCode}` : `Removed ${removed.length} classes`, {
      label: 'Undo',
      onPress: () => removed.forEach(addClass),
    });
  };
  const add = () => setIsAddSheetVisible(true);
  const importClasses = () => {
    setIsAddSheetVisible(false);
    router.push('/schedule/import');
  };
  // A class keeps its color from day to day: it goes by its place in the whole schedule, not in one day's list.
  const placeOf = new Map(classes.map((item, index) => [item.id, index]));

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={[styles.safeArea, wide && styles.safeAreaWide]} edges={['top']}>
        <View style={styles.header}>
          <View style={styles.titles}>
            <ThemedText type="subtitle" accessibilityRole="header" numberOfLines={1}>
              Schedule
            </ThemedText>
          </View>
          {isEditing ? (
            <View style={styles.headerActions}>
              <Button
                kind="quiet"
                label="Change"
                disabled={selected.length !== 1}
                onPress={() => setChanging(classes.find((item) => item.id === selected[0]))}
                style={styles.action}
              />
              <Button
                kind="quietDanger"
                label="Delete"
                accessibilityLabel={`Delete ${selected.length} selected`}
                disabled={selected.length === 0}
                onPress={deleteSelected}
                style={styles.action}
              />
              <Button kind="quiet" label="Done" onPress={finishEditing} style={styles.action} />
            </View>
          ) : classes.length > 0 ? (
            <View style={styles.headerActions}>
              <Button kind="quiet" label="Edit" onPress={() => setIsEditing(true)} style={styles.action} />
              {wide ? (
                <Button icon="plus" label="Add class" onPress={add} style={styles.addWide} />
              ) : (
                <IconButton icon="plus" label="Add class" kind="tinted" size={40} onPress={add} />
              )}
            </View>
          ) : null}
        </View>

        {classes.length === 0 ? (
          <View style={styles.empty}>
            <View style={[styles.emptyIcon, { backgroundColor: withOpacity(theme.primary, 0.12) }]}>
              <Icon name="calendar" color={theme.primary} size={32} />
            </View>
            <ThemedText type="heading" style={styles.centered}>
              No classes yet
            </ThemedText>
            <ThemedText themeColor="textSecondary" style={styles.centered}>
              Add your classes to see when to leave, how to get to each room and where to park.
            </ThemedText>
            <View style={styles.firstActions}>
              <Button label="Add a class" onPress={add} />
              <Button kind="tinted" icon="import" label="Import from MyMav" onPress={importClasses} />
            </View>
          </View>
        ) : wide ? (
          <View style={styles.week}>
            <WeekView classes={classes} now={currentTime} onPress={handlePressClass} selectedIds={isEditing ? selected : undefined} />
          </View>
        ) : (
          <>
            <View style={styles.days}>
              <DayPicker label="Day" today={today} selected={day === null ? [] : [day]} onToggle={setPickedDay} />
            </View>
            <FlatList
              data={shown}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.list}
              renderItem={({ item }) => (
                <ClassListItem
                  scheduleClass={item}
                  index={placeOf.get(item.id)}
                  onPress={handlePressClass}
                  selection={isEditing ? { selected: selected.includes(item.id) } : undefined}
                />
              )}
              ListEmptyComponent={
                <ThemedText themeColor="textSecondary" style={styles.emptyDay}>
                  {day === null ? 'No classes in your schedule.' : `No classes on ${WEEKDAY_NAMES[day]}.`}
                </ThemedText>
              }
            />
          </>
        )}
      </SafeAreaView>

      <AddClassSheet visible={isAddSheetVisible} onClose={() => setIsAddSheetVisible(false)} onImport={importClasses} />
      <AddClassSheet
        visible={!!changing}
        editing={changing}
        onClose={() => {
          setChanging(undefined);
          finishEditing();
        }}
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1, width: '100%', maxWidth: CONTENT_MAX_WIDTH, alignSelf: 'center', paddingTop: Spacing.three },
  // The week needs the room a list doesn't.
  safeAreaWide: { maxWidth: 1240, paddingTop: Spacing.four },
  // One height with or without the buttons, so nothing below moves going in and out of Edit.
  header: { minHeight: 48, flexDirection: 'row', gap: Spacing.two, alignItems: 'center', paddingLeft: Spacing.three + 4, paddingRight: Spacing.three },
  titles: { flex: 1 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  action: { paddingHorizontal: Spacing.two + 2 },
  addWide: { minHeight: 44, paddingHorizontal: Spacing.three + 2 },
  days: { paddingHorizontal: Spacing.three, paddingTop: Spacing.two, paddingBottom: Spacing.one },
  // The list, not the screen, carries the side padding: the ScrollView clips anything outside
  // its bounds, so the cards' status ring needs room inside it on every side.
  list: { gap: Spacing.two + 2, paddingHorizontal: Spacing.three, paddingTop: Spacing.two, paddingBottom: Spacing.four },
  week: { flex: 1, padding: Spacing.three, paddingBottom: Spacing.four },
  emptyDay: { textAlign: 'center', paddingVertical: Spacing.five },
  // In the middle, a little above center, where the eye rests.
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.two, paddingHorizontal: Spacing.five, paddingBottom: '20%' },
  emptyIcon: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.two },
  centered: { textAlign: 'center', maxWidth: 340 },
  firstActions: { alignSelf: 'stretch', maxWidth: 340, width: '100%', marginHorizontal: 'auto', gap: Spacing.two, marginTop: Spacing.three },
});
