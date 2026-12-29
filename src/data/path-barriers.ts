import type { Coordinate } from '@/types/map';

/**
 * What a walk can't go through that the map doesn't draw, kept by hand. `npm run import:osm` and
 * `npm run join:paths` read it when they join paths that nearly meet (tools/osm/join.ts). A route that cuts
 * through a fence or over the creek is fixed here: add the line, run join:paths, then npm test.
 */

/** Lots nobody walks across: garages (a building to a walker), gated apartment parking and building sites. */
export const CLOSED_LOT_IDS: readonly string[] = [
  'lot-maverick-garage',
  'lot-west-campus-garage',
  'lot-park-north',
  'lot-park-central',
  'lot-park-south',
  'lot-campus-edge',
  'lot-centennial-court',
  'lot-traced-midtown-urban-parking',
  'lot-heights-on-pecan',
  'lot-construction-1',
];

/** Of those, the ones with walls: nothing is joined through them either. */
export const GARAGE_LOT_IDS: readonly string[] = [
  'lot-maverick-garage',
  'lot-west-campus-garage',
  'lot-park-north',
  'lot-park-central',
  'lot-park-south',
  'lot-campus-edge',
];

/** Campus streets people cross anywhere, not only at the corner. The busy ones (Cooper, Mitchell, UTA Boulevard...) aren't here. */
export const QUIET_STREETS: readonly string[] = [
  'College Street',
  'Greek Row Drive',
  'Kerby Street',
  'Planetarium Place',
  'South Nedderman Drive',
  'South Oak Street',
  'South West Street',
  'Spaniolo Drive',
  'Speer Street',
  'Summit Avenue',
  'West 1st Street',
  'West 3rd Street',
  'West 4th Street',
  'West Nedderman Drive',
];

/** Fences, walls and water, as lines. The creek is read off OpenStreetMap, to within a few steps. */
export const PATH_BARRIERS: { what: string; line: Coordinate[] }[] = [
  {
    what: 'Trading House Creek, Mitchell Street to Pecan Street',
    line: [
      { lat: 32.72685, lng: -97.11186 },
      { lat: 32.72671, lng: -97.11158 },
      { lat: 32.7265, lng: -97.11116 },
      { lat: 32.72646, lng: -97.11104 },
      { lat: 32.72635, lng: -97.1108 },
      { lat: 32.7265, lng: -97.11069 },
      { lat: 32.72661, lng: -97.11046 },
      { lat: 32.72651, lng: -97.1102 },
      { lat: 32.72626, lng: -97.10998 },
      { lat: 32.72609, lng: -97.1098 },
      { lat: 32.72604, lng: -97.10946 },
      { lat: 32.72578, lng: -97.1093 },
      { lat: 32.72563, lng: -97.10913 },
      { lat: 32.72556, lng: -97.10889 },
    ],
  },
  {
    what: 'Trading House Creek, Cooper Street to Mitchell Street (its two bridges are paths of their own)',
    line: [
      { lat: 32.72767, lng: -97.11438 },
      { lat: 32.72746, lng: -97.11404 },
      { lat: 32.72735, lng: -97.11357 },
      { lat: 32.72718, lng: -97.11304 },
      { lat: 32.72714, lng: -97.11236 },
      { lat: 32.72697, lng: -97.11203 },
      { lat: 32.72686, lng: -97.11186 },
    ],
  },
  {
    what: 'Trading House Creek, through Doug Russell Park',
    line: [
      { lat: 32.7282, lng: -97.11652 },
      { lat: 32.72803, lng: -97.11609 },
      { lat: 32.72778, lng: -97.11568 },
      { lat: 32.72789, lng: -97.11525 },
      { lat: 32.7278, lng: -97.11478 },
    ],
  },
  {
    what: 'The creek west of the Maverick Activities Center',
    line: [
      { lat: 32.73387, lng: -97.12016 },
      { lat: 32.73342, lng: -97.12 },
      { lat: 32.73308, lng: -97.11983 },
      { lat: 32.73248, lng: -97.1195 },
      { lat: 32.73206, lng: -97.11923 },
      { lat: 32.73155, lng: -97.1189 },
      { lat: 32.73104, lng: -97.11849 },
    ],
  },
];
