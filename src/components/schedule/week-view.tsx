import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { displayTime } from '@/components/settings/time-format';
import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { HOVER_FILL, HOVER_TEXT, RIPPLE } from '@/components/ui/ripple';
import { getClassFlagColor, withOpacity } from '@/constants/schedule';
import { Radius, Spacing } from '@/constants/theme';
import { getMinutesSinceMidnight, meetsOn, parseTimeString, WEEKDAY_NAMES } from '@/context/schedule-context';
import { buildingLabel } from '@/data/buildings';
import { useTheme } from '@/hooks/use-theme';
import { useTimeFormat } from '@/state/time-format';
import type { ScheduleClass } from '@/types/schedule';

const HOUR_PX = 68;
const TIME_COLUMN = 64;
/** Room for a short class's two lines. */
const MIN_BLOCK_PX = 46;

type Block = { item: ScheduleClass; start: number; end: number; color: string };

/** Classes at the same time share the column's width; the rest get all of it. */
function sideBySide(blocks: Block[]) {
  return blocks.map((block) => {
    const clashing = blocks.filter((other) => other.start < block.end && block.start < other.end);
    return { ...block, share: clashing.length, place: clashing.indexOf(block) };
  });
}

/**
 * The whole week at once, for a window wide enough to show it: a column a day, the classes at their hours, and
 * a line at the time now. Saturday and Sunday appear only when something meets then. Pressing a day's heading
 * shows that day alone; pressing it again, or Week, brings the week back.
 */
export function WeekView({
  classes,
  now,
  onPress,
  selectedIds,
}: {
  classes: ScheduleClass[];
  now: Date;
  onPress: (scheduleClass: ScheduleClass) => void;
  /** Edit mode: the blocks become checkboxes. */
  selectedIds?: string[];
}) {
  const theme = useTheme();
  const timeFormat = useTimeFormat();
  const blocks = classes
    .map((item, index) => ({ item, start: parseTimeString(item.startTime), end: parseTimeString(item.endTime), color: getClassFlagColor(item.courseCode, index) }))
    .filter(({ start, end }) => !isNaN(start) && end > start);
  const days = [0, 1, 2, 3, 4, 5, 6].filter(
    (day) => (day >= 1 && day <= 5) || blocks.some(({ item }) => item.days?.length && meetsOn(item, day))
  );
  const [pickedDay, setPickedDay] = useState<number | null>(null);
  // A picked weekend day goes back to the week if its last class is removed.
  const picked = pickedDay !== null && days.includes(pickedDay) ? pickedDay : null;
  const shownDays = picked === null ? days : [picked];
  const minutes = getMinutesSinceMidnight(now);
  const today = now.getDay();
  const from = Math.floor(Math.min(9 * 60, ...blocks.map(({ start }) => start)) / 60);
  const to = Math.ceil(Math.max(17 * 60, ...blocks.map(({ end }) => end)) / 60);
  const hours = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const y = (at: number) => ((at - from * 60) / 60) * HOUR_PX;
  const nowY = minutes >= from * 60 && minutes <= to * 60 ? y(minutes) : null;
  const hourLabel = (hour: number) =>
    timeFormat === '24-hour' ? `${String(hour).padStart(2, '0')}:00` : `${hour % 12 || 12} ${hour % 24 < 12 ? 'AM' : 'PM'}`;

  return (
    <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <View style={[styles.head, { borderBottomColor: theme.border }]}>
        <View style={styles.corner}>
          {picked !== null ? (
            <Pressable {...HOVER_TEXT} accessibilityRole="button" accessibilityLabel="Show the whole week" onPress={() => setPickedDay(null)} style={styles.back}>
              <ThemedText type="smallBold" themeColor="primary">
                Week
              </ThemedText>
            </Pressable>
          ) : null}
        </View>
        {days.map((day) => {
          const date = new Date(now);
          date.setDate(now.getDate() + day - today);
          const isToday = day === today;
          return (
            <Pressable
              {...HOVER_FILL}
              key={day}
              accessibilityRole="button"
              accessibilityLabel={`${WEEKDAY_NAMES[day]} ${date.getDate()}${isToday ? ', today' : ''}`}
              aria-pressed={day === picked}
              onPress={() => setPickedDay(day === picked ? null : day)}
              style={[styles.dayName, day === picked && { backgroundColor: withOpacity(theme.primary, 0.14) }]}>
              <ThemedText type="small" themeColor={isToday ? 'primary' : 'textSecondary'} style={styles.dayWord}>
                {WEEKDAY_NAMES[day].slice(0, 3)}
              </ThemedText>
              <View style={[styles.date, isToday && { backgroundColor: theme.primary }]}>
                <ThemedText type="smallBold" style={{ color: isToday ? theme.onPrimary : theme.text }}>
                  {date.getDate()}
                </ThemedText>
              </View>
            </Pressable>
          );
        })}
      </View>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={{ height: (to - from) * HOUR_PX }}>
          {hours.map((hour) => (
            <View key={hour} pointerEvents="none" style={[styles.hour, { top: y(hour * 60) }]}>
              <ThemedText type="caption" themeColor="textSecondary" style={styles.hourText}>
                {hourLabel(hour)}
              </ThemedText>
              <View style={[styles.hourLine, { backgroundColor: theme.border }]} />
            </View>
          ))}
          <View style={styles.columns}>
            {shownDays.map((day) => (
              <View key={day} style={[styles.column, { borderLeftColor: theme.border }]}>
                {day === today && nowY !== null ? <View pointerEvents="none" style={[styles.now, { top: nowY, backgroundColor: theme.danger }]} /> : null}
                {sideBySide(blocks.filter(({ item }) => meetsOn(item, day))).map(({ item, start, end, color, share, place }) => {
                  const selected = selectedIds?.includes(item.id);
                  const done = day === today && item.status === 'done';
                  return (
                    <Pressable
                      {...RIPPLE}
                      key={item.id}
                      accessibilityRole={selectedIds ? 'checkbox' : 'button'}
                      aria-checked={selectedIds ? selected : undefined}
                      accessibilityLabel={`${WEEKDAY_NAMES[day]}: ${item.courseCode}, ${item.courseName}, ${displayTime(item.startTime, timeFormat)} to ${displayTime(item.endTime, timeFormat)}, ${buildingLabel(item.buildingId)} ${item.roomNumber}`}
                      onPress={() => onPress(item)}
                      style={[
                        styles.block,
                        {
                          top: y(start) + 1,
                          height: Math.max(MIN_BLOCK_PX, y(end) - y(start) - 2),
                          left: `${(place / share) * 100}%`,
                          width: `${100 / share}%`,
                        },
                      ]}>
                      <View
                        style={[
                          styles.blockFill,
                          { backgroundColor: theme.card, borderLeftColor: color },
                          selected && { outlineColor: theme.primary, outlineWidth: 2, outlineStyle: 'solid' },
                          done && styles.done,
                        ]}>
                        <View style={[StyleSheet.absoluteFill, { backgroundColor: withOpacity(color, 0.16) }]} />
                        <View style={styles.blockTop}>
                          <ThemedText type="smallBold" numberOfLines={1} style={styles.code}>
                            {item.courseCode}
                          </ThemedText>
                          {selectedIds && !selected ? <View style={[styles.pick, { borderColor: theme.textSecondary }]} /> : null}
                          {selected || (done && !selectedIds) ? <Icon name="check" color={selected ? theme.primary : theme.textSecondary} size={16} /> : null}
                        </View>
                        <ThemedText type="caption" numberOfLines={1}>
                          {buildingLabel(item.buildingId)} {item.roomNumber}
                        </ThemedText>
                        {end - start >= 70 ? (
                          <ThemedText type="caption" themeColor="textSecondary" numberOfLines={2}>
                            {item.courseName}
                          </ThemedText>
                        ) : null}
                      </View>
                    </Pressable>
                  );
                })}
                {/* The line passes behind the classes, so it never strikes out a name; its dot stays in front. */}
                {day === today && nowY !== null ? <View pointerEvents="none" style={[styles.nowDot, { top: nowY - 4, backgroundColor: theme.danger }]} /> : null}
              </View>
            ))}
          </View>
          {picked !== null && !blocks.some(({ item }) => meetsOn(item, picked)) ? (
            <ThemedText themeColor="textSecondary" style={styles.none}>{`No classes on ${WEEKDAY_NAMES[picked]}.`}</ThemedText>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexShrink: 1, borderRadius: Radius.panel, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  head: { flexDirection: 'row', paddingVertical: Spacing.one, borderBottomWidth: StyleSheet.hairlineWidth },
  corner: { width: TIME_COLUMN, alignItems: 'center', justifyContent: 'center' },
  back: { minHeight: 44, justifyContent: 'center' },
  dayName: { flexGrow: 1, flexBasis: 0, minHeight: 44, borderRadius: Radius.control, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  dayWord: { fontWeight: 500 },
  date: { minWidth: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingVertical: Spacing.three },
  hour: { position: 'absolute', left: 0, right: 0, height: 0, flexDirection: 'row', alignItems: 'center' },
  hourText: { width: TIME_COLUMN, paddingRight: Spacing.two + 2, textAlign: 'right', fontVariant: ['tabular-nums'] },
  hourLine: { flex: 1, height: StyleSheet.hairlineWidth },
  columns: { ...StyleSheet.absoluteFill, left: TIME_COLUMN, flexDirection: 'row' },
  none: { position: 'absolute', top: HOUR_PX * 1.5 - 12, left: TIME_COLUMN, right: 0, textAlign: 'center' },
  column: { flexGrow: 1, flexBasis: 0, borderLeftWidth: StyleSheet.hairlineWidth },
  block: { position: 'absolute', paddingHorizontal: 3, borderRadius: Radius.control },
  blockFill: { flex: 1, borderRadius: 8, borderLeftWidth: 4, paddingHorizontal: Spacing.two, paddingVertical: 5, overflow: 'hidden' },
  blockTop: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  code: { flex: 1 },
  // An empty circle in Edit: this can be picked.
  pick: { width: 16, height: 16, borderRadius: 8, borderWidth: 1.5 },
  done: { opacity: 0.6 },
  now: { position: 'absolute', left: 0, right: 0, height: 2, marginTop: -1 },
  nowDot: { position: 'absolute', left: -5, width: 8, height: 8, borderRadius: 4 },
});
