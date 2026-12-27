import type { Coordinate } from '@/types/map';

/** What the map in view can be asked to do from a button outside it; the focused CampusMapView fills it in. */
export const mapCommands: { centerOn?: (coordinate: Coordinate) => void } = {};
