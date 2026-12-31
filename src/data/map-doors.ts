import type { Coordinate } from '@/types/map';

/**
 * Doors that indoor-edits.json doesn't have: of buildings with no indoor map, and ones an indoor map misses. A route to
 * the building can end at them; one to a room still goes in by a door on the indoor map. Only doors someone could see:
 * read December 2026 off openstreetmap.org, which marks them. A building with no doors at all is reached from any path
 * beside it, so list all of its main doors or none: with one listed, every route goes round to that one.
 */
export const MAP_DOORS: { poiId: string; at: Coordinate }[] = [
  { poiId: 'student-university-center', at: { lat: 32.731604, lng: -97.110019 } },
  { poiId: 'student-university-center', at: { lat: 32.731216, lng: -97.110562 } },
  { poiId: 'academic-seir-building', at: { lat: 32.727984, lng: -97.113138 } },
  { poiId: 'academic-seir-building', at: { lat: 32.727787, lng: -97.11285 } },
  { poiId: 'academic-trimble-hall', at: { lat: 32.729818, lng: -97.111838 } },
  { poiId: 'student-uta-bookstore', at: { lat: 32.733214, lng: -97.10948 } },
  { poiId: 'student-uta-bookstore', at: { lat: 32.733532, lng: -97.109565 } },
  { poiId: 'student-uta-bookstore', at: { lat: 32.733528, lng: -97.109286 } },
];
