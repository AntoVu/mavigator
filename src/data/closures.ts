import type { Coordinate } from '@/types/map';

/**
 * Places nobody can walk through for now. Routes go around them, and don't end at a door inside one. When an area
 * reopens, delete its entry: that is all it takes for routes to use it again. `npm run check:map` lists the ones
 * whose `checkBy` has passed. See developer_documents/MAP_UPKEEP.md.
 */
export type Closure = {
  id: string;
  name: string;
  /** What the app says about it. */
  why: string;
  /** The fence, as near as it can be read. A path that only touches it stays open. */
  area: Coordinate[];
  /** Set when part of a building is closed with it: its rooms and doors in this outline, drawn roughly, can't be reached. */
  inside?: { poiId: string; area: Coordinate[] };
  /** Where this came from. */
  source: string;
  /** When to look again: the announced end, or sooner where none was given. */
  checkBy: string;
};

export const CLOSURES: Closure[] = [
  {
    id: 'university-center-west',
    name: 'University Center, west half',
    why: 'Being rebuilt. The east half, with Connection Cafe, is open.',
    area: [
      { lat: 32.732308, lng: -97.112198 },
      { lat: 32.732293, lng: -97.111596 },
      { lat: 32.732197, lng: -97.111596 },
      { lat: 32.732192, lng: -97.11123 },
      { lat: 32.732043, lng: -97.111224 },
      { lat: 32.732043, lng: -97.110772 },
      { lat: 32.73198, lng: -97.110772 },
      { lat: 32.73198, lng: -97.110897 },
      { lat: 32.731882, lng: -97.110897 },
      { lat: 32.731882, lng: -97.11111 },
      { lat: 32.731216, lng: -97.111116 },
      { lat: 32.731216, lng: -97.111074 },
      { lat: 32.731178, lng: -97.111074 },
      { lat: 32.731204, lng: -97.112222 },
      { lat: 32.731947, lng: -97.11221 },
      { lat: 32.732099, lng: -97.112201 },
    ],
    inside: { poiId: 'student-university-center', area: [{ lat: 32.732195, lng: -97.112346 }, { lat: 32.732181, lng: -97.111067 }, { lat: 32.731127, lng: -97.111085 }, { lat: 32.731141, lng: -97.112363 }] },
    source: 'UTA 2026-2027 parking map; fence from openstreetmap.org; The Shorthorn, August 2026: done by late December 2028',
    checkBy: '2027-05-15',
  },
  {
    id: 'central-library-back',
    name: 'Behind the Central Library',
    why: 'Roof work. The front door is open.',
    area: [
      { lat: 32.72978, lng: -97.11316 },
      { lat: 32.72978, lng: -97.113247 },
      { lat: 32.729898, lng: -97.113247 },
      { lat: 32.729898, lng: -97.113175 },
      { lat: 32.73005, lng: -97.113175 },
      { lat: 32.730047, lng: -97.112656 },
      { lat: 32.72981, lng: -97.112273 },
      { lat: 32.729437, lng: -97.112273 },
      { lat: 32.729434, lng: -97.112602 },
      { lat: 32.729351, lng: -97.112623 },
      { lat: 32.729346, lng: -97.113124 },
      { lat: 32.729384, lng: -97.113127 },
      { lat: 32.729384, lng: -97.113181 },
      { lat: 32.72956, lng: -97.113181 },
      { lat: 32.72956, lng: -97.113262 },
      { lat: 32.729639, lng: -97.113262 },
      { lat: 32.729639, lng: -97.11316 },
      { lat: 32.729394, lng: -97.11316 },
      { lat: 32.729394, lng: -97.112695 },
      { lat: 32.729976, lng: -97.112695 },
      { lat: 32.729976, lng: -97.11316 },
    ],
    source: 'UTA Libraries, July 2026: front entrance only, six to eight weeks from the fall; fence from openstreetmap.org',
    checkBy: '2027-01-19',
  },
  {
    id: 'life-science',
    name: 'Around the Life Science Building',
    why: 'Construction on Planetarium Place and South Nedderman Drive.',
    area: [
      { lat: 32.728803, lng: -97.113198 },
      { lat: 32.728803, lng: -97.113252 },
      { lat: 32.728443, lng: -97.113252 },
      { lat: 32.728367, lng: -97.113117 },
      { lat: 32.728347, lng: -97.112481 },
      { lat: 32.728155, lng: -97.112475 },
      { lat: 32.728145, lng: -97.112287 },
      { lat: 32.728297, lng: -97.11223 },
      { lat: 32.72836, lng: -97.112158 },
      { lat: 32.729169, lng: -97.112158 },
      { lat: 32.729169, lng: -97.112305 },
      { lat: 32.728629, lng: -97.112305 },
      { lat: 32.728632, lng: -97.112517 },
      { lat: 32.728763, lng: -97.112517 },
      { lat: 32.728768, lng: -97.112658 },
      { lat: 32.728561, lng: -97.112658 },
      { lat: 32.728561, lng: -97.112691 },
      { lat: 32.728521, lng: -97.112691 },
      { lat: 32.728521, lng: -97.113096 },
      { lat: 32.728483, lng: -97.113096 },
      { lat: 32.728488, lng: -97.113141 },
      { lat: 32.728574, lng: -97.113141 },
      { lat: 32.728574, lng: -97.113198 },
    ],
    source: 'UTA Campus Operations: through November 2027; fence from openstreetmap.org',
    checkBy: '2027-08-15',
  },
  {
    id: 'fine-arts-greek-row',
    name: 'Fine Arts passage from Greek Row',
    why: 'Roof work. The Cooper Street bridge is reached by the steps on either side.',
    area: [
      { lat: 32.730779, lng: -97.115532 },
      { lat: 32.730779, lng: -97.114963 },
      { lat: 32.730595, lng: -97.114963 },
      { lat: 32.730595, lng: -97.115287 },
      { lat: 32.730529, lng: -97.115287 },
      { lat: 32.730529, lng: -97.115532 },
    ],
    source: 'UTA Parking and Transportation, August 2026, no end date; outline from openstreetmap.org',
    checkBy: '2027-01-19',
  },
  {
    id: 'lot-38',
    name: 'Part of Lot 38',
    why: 'Used by the University Center builders.',
    area: [
      { lat: 32.732981, lng: -97.109744 },
      { lat: 32.732976, lng: -97.109306 },
      { lat: 32.732401, lng: -97.109316 },
      { lat: 32.732406, lng: -97.109754 },
    ],
    source: 'UTA 2026-2027 parking map',
    checkBy: '2027-05-15',
  },
];
