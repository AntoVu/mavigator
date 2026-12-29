import { CAMPUS_POIS } from '@/data/campus-pois';
import { WALKWAY_EDGES, WALKWAY_NODES } from '@/data/campus-walkways';
import { buildGraph } from '@/routing/graph';
import { findRoute } from '@/routing/route';

// Walks that used to go the long way round because the paths on the map didn't quite meet (tools/osm/join.ts).
// The limits leave room for the map to change; the lengths before are what a regression would bring back.
const graph = buildGraph(WALKWAY_NODES, WALKWAY_EDGES);
const place = (code: string) => CAMPUS_POIS.find((poi) => poi.abbreviation === code)!;
const meters = (from: string, to: string) => {
  const [a, b] = [place(from), place(to)];
  return findRoute(graph, a.coordinate, b.coordinate, { fromPoiId: a.id, toPoiId: b.id })!.totalDistanceMeters;
};

it.each([
  ['LIBR', 'PKH', 250, 314],
  ['KC', 'COBA', 150, 214],
  ['KC', 'SWSH', 260, 311],
  ['FA', 'NH', 180, 227],
])('%s to %s is under %d m (it was %d)', (from, to, limit) => {
  expect(meters(from, to)).toBeLessThan(limit);
});

it('reaches every building, mapped doors or not', () => {
  const start = place('UC');
  const stranded = CAMPUS_POIS.filter((poi) => !findRoute(graph, start.coordinate, poi.coordinate, { fromPoiId: start.id, toPoiId: poi.id }));
  expect(stranded.map((poi) => poi.name)).toEqual([]);
});
