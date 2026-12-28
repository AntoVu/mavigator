import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import {
  CLASS_FLAG_COLORS,
  CLASS_STATUS_COLORS,
  getClassFlagColor,
  withOpacity,
} from '@/constants/schedule';
import { displayTime } from '@/components/settings/time-format';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { ScheduleClass } from '@/types/schedule';
import { buildingLabel } from '@/data/buildings';
import { formatDistance, formatDuration } from '@/routing/format';
import { useDistanceUnit } from '@/state/distance-unit';
import { useTimeFormat } from '@/state/time-format';
import { Icon } from '@/components/ui/icon';
import { RIPPLE } from '@/components/ui/ripple';

export { CLASS_FLAG_COLORS, getClassFlagColor };

type ClassListItemProps = {
  scheduleClass: ScheduleClass;
  onPress: (scheduleClass: ScheduleClass) => void;
  /** Edit mode on the Schedule list: the card becomes a checkbox. */
  selection?: { selected: boolean };
  color?: string;
  index?: number;
};

export function ClassListItem({
  scheduleClass,
  onPress,
  selection,
  color,
  index,
}: ClassListItemProps) {
  const timeFormat = useTimeFormat();
  const distanceUnit = useDistanceUnit();
  const isDone = scheduleClass.status === 'done' || scheduleClass.completed;
  const isInProgress =
    !isDone &&
    scheduleClass.startsInMinutes != null &&
    scheduleClass.startsInMinutes <= 0;
  const isUpcoming =
    !isDone &&
    (scheduleClass.status === 'upcoming' || scheduleClass.startsInMinutes != null);
  const flagColor = color ?? getClassFlagColor(scheduleClass.courseCode, index);

  // The class now is ringed in green, the next one in yellow; now wins, so a card never has two.
  const glowColor = isInProgress
    ? CLASS_STATUS_COLORS.inProgress
    : isUpcoming
      ? CLASS_STATUS_COLORS.upcoming
      : null;

  const statusLabel = isInProgress
    ? 'In progress'
    : scheduleClass.startsInMinutes != null && scheduleClass.startsInMinutes > 0
      ? `Upcoming class · Starts in ${formatDuration(scheduleClass.startsInMinutes)}`
      : 'Upcoming class';

  const theme = useTheme();

  const startTime = displayTime(scheduleClass.startTime, timeFormat);
  const endTime = displayTime(scheduleClass.endTime, timeFormat);

  return (
    <Pressable
      {...RIPPLE}
      onPress={() => onPress(scheduleClass)}
      accessibilityRole="button"
      accessibilityLabel={`${scheduleClass.courseCode}, ${scheduleClass.courseName}, ${startTime} to ${endTime}, ${buildingLabel(scheduleClass.buildingId)} ${scheduleClass.roomNumber}${isUpcoming ? `, ${statusLabel}` : isDone ? ', done' : ''}`}
      {...(selection && {
        accessibilityRole: 'checkbox' as const,
        accessibilityLabel: scheduleClass.courseCode,
        accessibilityState: { checked: selection.selected },
        'aria-checked': selection.selected,
      })}
      style={styles.pressable}>
      <View
        testID="class-card"
        style={[
          styles.card,
          { backgroundColor: theme.card },
          glowColor
            ? {
                borderColor: withOpacity(glowColor, 0.45),
                boxShadow: `0 0 0 2px ${withOpacity(glowColor, 0.35)}`,
              }
            : null,
        ]}>
        {selection ? (
          <View
            testID="class-select-mark"
            style={[
              styles.selectCircle,
              selection.selected
                ? { backgroundColor: theme.primary, borderColor: theme.primary }
                : { borderColor: theme.textSecondary },
            ]}>
            {selection.selected ? (
              <View testID="class-select-tick">
                <Icon name="check" color={theme.onPrimary} size={16} />
              </View>
            ) : null}
          </View>
        ) : null}
        {/* When, then what and where: a column of times is what the eye runs down. */}
        <View style={styles.times}>
          <ThemedText type="smallBold" themeColor={isDone ? 'textSecondary' : 'text'} style={styles.time}>
            {startTime}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary" style={styles.time}>
            {endTime}
          </ThemedText>
        </View>
        <View testID="class-flag-bar" style={[styles.flagBar, { backgroundColor: flagColor }, isDone && styles.dimmed]} />
        <View style={styles.cardContent}>
          <ThemedText type="label" themeColor={isDone ? 'textSecondary' : 'text'} style={styles.course}>
            {scheduleClass.courseName}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {scheduleClass.courseCode} · {buildingLabel(scheduleClass.buildingId)} {scheduleClass.roomNumber}
          </ThemedText>
          {isUpcoming ? (
            <View style={styles.status}>
              <View style={[styles.statusDot, { backgroundColor: isInProgress ? CLASS_STATUS_COLORS.inProgress : CLASS_STATUS_COLORS.upcoming }]} />
              <ThemedText type="small" style={styles.statusText}>
                {statusLabel}
                {scheduleClass.distanceMiles != null
                  ? ` · ${formatDistance(scheduleClass.distanceMiles * 1609.344, distanceUnit)} away`
                  : ''}
                {scheduleClass.walkMinutes != null ? ` · ~${scheduleClass.walkMinutes} min walk` : ''}
              </ThemedText>
            </View>
          ) : null}
        </View>
        {isDone ? (
          <View testID="class-done-check" accessible accessibilityLabel="Done">
            <Icon name="check" color={CLASS_STATUS_COLORS.done} size={22} />
          </View>
        ) : selection ? null : (
          <Icon name="chevronRight" color={theme.textSecondary} size={18} />
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // The card's rounding, so the hover shade has the same corners.
  pressable: { borderRadius: Radius.card },
  card: {
    minHeight: 72,
    borderRadius: Radius.card,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three - 4,
    padding: Spacing.three,
    // Always reserve the border so the status ring doesn't shift the layout.
    borderWidth: 1,
    borderColor: 'transparent',
  },
  times: { width: 68 },
  // Same-width digits, so the times line up down the list.
  time: { fontVariant: ['tabular-nums'] },
  flagBar: { width: 4, borderRadius: 2, alignSelf: 'stretch' },
  dimmed: { opacity: 0.45 },
  cardContent: { flex: 1, gap: Spacing.half },
  course: { fontWeight: 600 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: Spacing.one },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { flex: 1, fontWeight: 500 },
  selectCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
