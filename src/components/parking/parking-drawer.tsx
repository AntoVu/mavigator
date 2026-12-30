import { useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { overlaySurface } from '@/components/map/map-legend';
import { LocateButton } from '@/components/map/locate-button';
import { MapDrawer, MapOverlay, OverlayChip } from '@/components/map/map-overlays';
import { ParkingMapLegend } from '@/components/map/parking-map-legend';
import {
  LotRow,
  useParkingRecommendation,
} from '@/components/parking/parking-recommendation-card';
import { displayTime } from '@/components/settings/time-format';
import { Tip } from '@/components/onboarding/tip';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { ThemedText } from '@/components/themed-text';
import { PARKING_ESTIMATE_COLORS } from '@/constants/parking-crowding';
import { NO_PERMIT, PARKING_DISCLAIMER } from '@/constants/parking-permits';
import { Radius, Spacing } from '@/constants/theme';
import { buildingName } from '@/data/buildings';
import { useTheme } from '@/hooks/use-theme';
import { useWideLayout } from '@/hooks/use-wide-layout';
import { formatDuration } from '@/routing/format';
import { parkingTargetStore } from '@/state/parking-target';
import { useTimeFormat } from '@/state/time-format';
import type { CampusLot } from '@/types/map';

type ParkingDrawerProps = {
  permitLabel: string;
  /** Which lot's walking route is currently drawn, if any. */
  selectedLotId?: string;
  /** The tapped lot's status and walk, shown instead of the best lot while set. */
  lotCard?: { title: string; status: string; walk: string };
  /** A note under the pass chip, e.g. that some restricted lots open to this pass at 1 PM. */
  notice?: string;
  onClearLot: () => void;
  onSelectLot: (lot: CampusLot) => void;
  onOpenPermit: () => void;
  /** While a building's card is open, the drawer steps aside for it. */
  covered?: boolean;
};

/**
 * The Parking tab's overlays (US-01): a permit chip at the top left, and a drawer showing the
 * best lot that opens to the top three lots and the legend.
 */
export function ParkingDrawer({
  permitLabel,
  selectedLotId,
  lotCard,
  notice,
  onClearLot,
  onSelectLot,
  onOpenPermit,
  covered = false,
}: ParkingDrawerProps) {
  const theme = useTheme();
  const timeFormat = useTimeFormat();
  const { height } = useWindowDimensions();
  const [open, setOpen] = useState(false);
  const wide = useWideLayout();
  const { target, nextClass, recommendations, note, crowdWarning } = useParkingRecommendation();
  const none = permitLabel === NO_PERMIT;
  const best = recommendations[0];
  // One line each while closed; full text when open.
  const lines = open ? undefined : 1;

  const legend = (
    <>
      <ParkingMapLegend />
      {wide ? null : <LocateButton />}
    </>
  );

  return (
    <MapOverlay>
      <View pointerEvents="box-none" style={styles.chips}>
        <OverlayChip accessibilityLabel={`Selected permit: ${permitLabel}. Tap to change it.`} onPress={onOpenPermit}>
          <View style={styles.chipRow}>
            <Icon name="car" color={theme.textSecondary} size={20} />
            <ThemedText type="label" numberOfLines={1} style={styles.chipText}>
              {none ? 'Choose a permit' : permitLabel}
            </ThemedText>
            <Icon name="chevronUpDown" color={theme.textSecondary} size={16} />
          </View>
        </OverlayChip>
        {target ? (
          <OverlayChip
            accessibilityLabel={`Parking for ${target.name}. Tap to plan for your next class instead.`}
            onPress={() => parkingTargetStore.set(null)}>
            <View style={styles.chipRow}>
              <ThemedText type="label" numberOfLines={1} style={styles.chipText}>
                {`For ${target.name}`}
              </ThemedText>
              <Icon name="close" color={theme.textSecondary} size={16} />
            </View>
          </OverlayChip>
        ) : null}
      </View>
      {notice ? (
        <View style={[styles.notice, overlaySurface(theme)]}>
          <View style={[styles.dot, { backgroundColor: PARKING_ESTIMATE_COLORS.restricted }]} />
          <ThemedText type="small">{notice}</ThemedText>
        </View>
      ) : null}
      {covered ? null : <Tip id="parking" text="Tap a lot to see if your permit works there, or a building to plan parking for it." />}

      {covered ? null : (
        <MapDrawer
          open={open}
          onToggle={() => setOpen((current) => !current)}
          label="parking details"
          header={
            lotCard ? (
              <>
                <ThemedText type="heading" numberOfLines={lines}>
                  {lotCard.title}
                </ThemedText>
                <ThemedText type="small" numberOfLines={lines}>
                  {lotCard.status}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary" numberOfLines={lines}>
                  {lotCard.walk}
                </ThemedText>
              </>
            ) : (
              <>
                {best ? (
                  <ThemedText type="small" themeColor="textSecondary" numberOfLines={lines}>
                    {target
                      ? `For ${target.name}, arriving now`
                      : nextClass
                        ? `For ${nextClass.courseCode} at ${displayTime(nextClass.startTime, timeFormat)} · ${buildingName(nextClass.buildingId)}`
                        : ''}
                  </ThemedText>
                ) : null}
                <ThemedText type="heading" numberOfLines={lines}>
                  {best ? `Best: ${best.lot.label} · ${formatDuration(best.walkMinutes)} walk` : none ? 'Where can you park?' : 'No class to park for'}
                </ThemedText>
                {best ? null : (
                  <ThemedText type="small" themeColor="textSecondary">
                    {none ? 'Pick your permit and the map shows which lots are open to you.' : note}
                  </ThemedText>
                )}
                {crowdWarning ? (
                  <View style={styles.crowdWarning}>
                    <View style={[styles.dot, { backgroundColor: PARKING_ESTIMATE_COLORS.heavy }]} />
                    <ThemedText type="small" numberOfLines={lines} style={styles.chipText}>
                      {crowdWarning}
                    </ThemedText>
                  </View>
                ) : null}
              </>
            )
          }
          footer={
            lotCard ? (
              <Button kind="secondary" label="Show best lots" onPress={onClearLot} style={styles.action} />
            ) : none ? (
              <Button label="Choose your permit" onPress={onOpenPermit} style={styles.action} />
            ) : undefined
          }
          // The legend floats on the drawer's top edge, as on the Map tab, instead of filling the drawer.
          above={legend}>
          {recommendations.length ? (
            <ScrollView style={wide ? undefined : { maxHeight: height * 0.2 }} accessibilityLabel="Parking recommendations">
              {recommendations.map((recommendation, index) => (
                <LotRow
                  key={recommendation.lot.id}
                  recommendation={recommendation}
                  best={index === 0}
                  selected={recommendation.lot.id === selectedLotId}
                  onPress={() => onSelectLot(recommendation.lot)}
                />
              ))}
            </ScrollView>
          ) : null}
          {/* Inside the open drawer only, so it never covers the map. */}
          <ThemedText type="small" themeColor="textSecondary">
            {PARKING_DISCLAIMER}
          </ThemedText>
        </MapDrawer>
      )}
    </MapOverlay>
  );
}

const styles = StyleSheet.create({
  chips: { alignSelf: 'stretch', flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chipRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  chipText: { flexShrink: 1 },
  crowdWarning: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + 2,
    borderRadius: Radius.card,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  action: { marginTop: Spacing.three - 4 },
});
