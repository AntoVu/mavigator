import { createStore, useStore } from '@/state/create-store';
import type { StartPoint } from '@/routing/start-point';
import { CAMPUS_BOUNDS } from '@/constants/campus';
import { setPinnedLocation, useUserLocation, type UserLocation } from '@/state/user-location';
import type { Coordinate } from '@/types/map';

/** Where routes start from, chosen in the start-point sheet. Null until the user picks; see useStartPoint. */
export const startPointStore = createStore<StartPoint | null>(null);

const CURRENT_LOCATION: StartPoint = { kind: 'currentLocation' };

/**
 * The start a route uses: the one picked, or, before anything is picked, where the user is standing
 * when GPS puts them on campus. A first route used to come up empty until a start was chosen by hand.
 * Null when there is nothing to go on (GPS off, or at home), and the route screen asks.
 */
export function startPointOrHere(picked: StartPoint | null, here: UserLocation | null): StartPoint | null {
  if (picked) return picked;
  if (!here) return null;
  const { minLat, maxLat, minLng, maxLng } = CAMPUS_BOUNDS;
  const { lat, lng } = here.coordinate;
  return lat >= minLat && lat <= maxLat && lng >= minLng && lng <= maxLng ? CURRENT_LOCATION : null;
}

export function useStartPoint(): StartPoint | null {
  return startPointOrHere(useStore(startPointStore), useUserLocation());
}

export function setStartPoint(startPoint: StartPoint | null) {
  startPointStore.set(startPoint);
}

/** Long-press on a map: the pin stands in for a GPS fix, so routes start from it ("Current Location"). */
export function dropPin(coordinate: Coordinate) {
  setPinnedLocation(coordinate);
  setStartPoint({ kind: 'currentLocation' });
}
