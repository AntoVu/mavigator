import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { CampusMapView } from '@/components/map/campus-map-view';
import { MapLegend, overlaySurface } from '@/components/map/map-legend';
import { LocateButton } from '@/components/map/locate-button';
import { MapOverlay, OVERLAY_EDGE, WIDE_MAP_INSETS } from '@/components/map/map-overlays';
import { MapSearch } from '@/components/map/map-search';
import { Tip } from '@/components/onboarding/tip';
import { POI_CARD_HEIGHT, PoiInfoSheet } from '@/components/map/poi-info-sheet';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing, TOUCH_TARGET } from '@/constants/theme';
import { CAMPUS_POIS } from '@/data/campus-pois';
import { useTheme } from '@/hooks/use-theme';
import { useWideLayout } from '@/hooks/use-wide-layout';
import { amenityById, buildingsWith, type AmenityId } from '@/routing/amenities';
import { dropPin } from '@/state/start-point';
import { clearPinnedLocation, useUserLocation } from '@/state/user-location';
import type { PointOfInterest } from '@/types/map';
import { HOVER_TEXT } from '@/components/ui/ripple';

export default function MapScreen() {
  const router = useRouter();
  const theme = useTheme();
  const [selectedPoi, setSelectedPoi] = useState<PointOfInterest | null>(null);
  // A searched building: the map glides there, then its card opens. Whichever is open is drawn in the
  // destination red, so it stands out among its neighbors.
  const [flyTo, setFlyTo] = useState<PointOfInterest | null>(null);
  // The amenity the search is showing ("vending"): the buildings that have one get its letter.
  const [showing, setShowing] = useState<AmenityId | null>(null);
  const userLocation = useUserLocation();
  const pinned = userLocation?.source === 'pinned';
  const wide = useWideLayout();
  const open = selectedPoi ?? flyTo;

  return (
    <ThemedView style={styles.container}>
      {/* The map fills the screen, status bar included; everything else floats over it. */}
      <CampusMapView
        pois={CAMPUS_POIS}
        onSelectPoi={setSelectedPoi}
        onPressLand={() => setSelectedPoi(null)}
        onLongPressCoordinate={dropPin}
        flyTo={flyTo}
        onFlyEnd={() => {
          setSelectedPoi(flyTo);
          setFlyTo(null);
        }}
        revealPoi={selectedPoi}
        // A card is about to be there when a search lands, and the map must already allow for it.
        insets={wide ? WIDE_MAP_INSETS : { top: 72, left: 0, bottom: POI_CARD_HEIGHT }}
        routeEnds={open ? { destination: open.id } : undefined}
        badges={showing ? { poiIds: buildingsWith(showing), glyph: amenityById(showing)!.glyph } : undefined}
        userLocation={userLocation ? { coordinate: userLocation.coordinate, pinned } : undefined}
      />
      <MapOverlay>
        <MapSearch
          onPickBuilding={(id) => {
            setSelectedPoi(null);
            setFlyTo(CAMPUS_POIS.find((poi) => poi.id === id) ?? null);
          }}
          onPickRoom={(building, room) => router.push({ pathname: '/map/route', params: { building, room } })}
          onPickAmenity={(amenity) => router.push({ pathname: '/map/route', params: { amenity } })}
          onShowAmenity={setShowing}
        />
        {pinned && !(wide && selectedPoi) ? (
          <View style={[styles.banner, overlaySurface(theme)]}>
            <ThemedText type="small" style={styles.bannerText}>
              Starting from your dropped pin
            </ThemedText>
            <Pressable {...HOVER_TEXT} accessibilityRole="button" accessibilityLabel="Remove the dropped pin" onPress={clearPinnedLocation} style={styles.clear}>
              <ThemedText type="smallBold" themeColor="primary">
                Remove
              </ThemedText>
            </Pressable>
          </View>
        ) : null}
        <View pointerEvents="box-none" style={styles.foot}>
          {selectedPoi ? null : (
            <Tip id="map" text="Tap a building to look inside or get directions. Press and hold the map to drop a pin to start from." />
          )}
          <View pointerEvents="box-none" style={styles.footRow}>
            {/* A floor plan may need the whole height of the column. */}
            {wide && selectedPoi ? null : <MapLegend />}
            {wide ? null : <LocateButton />}
          </View>
        </View>
      </MapOverlay>
      {/* A building or one of its rooms opens the same route screen a class does. */}
      <PoiInfoSheet
        poi={selectedPoi}
        onClose={() => setSelectedPoi(null)}
        onSetDestination={(poi, room) => {
          setSelectedPoi(null);
          router.push({ pathname: '/map/route', params: { building: poi.id, ...(room && { room }) } });
        }}
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  banner: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingLeft: Spacing.three,
    borderRadius: Radius.pill,
  },
  bannerText: { flex: 1 },
  clear: { minHeight: TOUCH_TARGET, justifyContent: 'center', paddingHorizontal: Spacing.three },
  // The bottom of the screen, where a thumb is.
  foot: { alignSelf: 'stretch', marginTop: 'auto', gap: OVERLAY_EDGE },
  footRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
});
