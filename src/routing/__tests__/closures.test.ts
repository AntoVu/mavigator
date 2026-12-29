import { CAMPUS_POIS } from '@/data/campus-pois';
import { WALKWAY_EDGES, WALKWAY_NODES } from '@/data/campus-walkways';
import { CLOSURES } from '@/data/closures';
import uc from '@/data/indoor/student-university-center';
import { closedPartOf, isInside, openHallways, openPaths } from '@/routing/closures';
import { distanceMeters } from '@/routing/geo';
import { buildGraph, extendGraph } from '@/routing/graph';
import { findRoute } from '@/routing/route';
import type { Coordinate, MapEdge, MapNode } from '@/types/map';

const at = (x: number, y: number): Coordinate => ({ lat: 32.73 + y * 1e-5, lng: -97.11 + x * 1e-5 });
const box = (x0: number, y0: number, x1: number, y1: number) => [at(x0, y0), at(x1, y0), at(x1, y1), at(x0, y1)];
const closure = { id: 'pit', name: 'Pit', why: '', area: box(20, -10, 40, 10), source: '', checkBy: '2027-01-01' };

describe('openPaths', () => {
  const nodes: MapNode[] = [at(0, 0), at(20, 0), at(40, 0), at(60, 0), at(15, 50), at(45, 50)].map((coordinate, i) => ({ id: `n${i}`, coordinate }));
  const edge = (from: number, to: number): MapEdge => ({ id: `${from}-${to}`, fromNodeId: `n${from}`, toNodeId: `n${to}`, distanceMeters: 1, walkable: true });
  const edges = [edge(0, 1), edge(1, 2), edge(2, 3), edge(1, 4), edge(4, 5), edge(5, 2)];

  it('takes out only what is inside, and keeps a path that stops at the fence', () => {
    expect(openPaths(nodes, edges, [closure]).map(({ id }) => id)).toEqual(['0-1', '2-3', '1-4', '4-5', '5-2']);
  });

  it('takes out nothing with nothing closed', () => {
    expect(openPaths(nodes, edges, [])).toBe(edges);
  });

  it('drops a scrap of path a fence cuts off', () => {
    const cutOff = [edge(0, 1), edge(1, 4), edge(4, 5), edge(1, 2), edge(2, 3)];
    expect(openPaths(nodes, cutOff, [closure]).map(({ id }) => id)).toEqual(['0-1', '1-4', '4-5']);
  });
});

describe('the campus as it is now', () => {
  const graph = buildGraph(WALKWAY_NODES, openPaths(WALKWAY_NODES, WALKWAY_EDGES));
  const buildings = CAMPUS_POIS.filter((poi) => poi.category !== 'outdoor');
  const [first] = buildings;
  const routes = buildings.slice(1).map((poi) => ({
    poi,
    route: findRoute(graph, first.coordinate, poi.coordinate, { fromPoiId: first.id, toPoiId: poi.id }),
  }));

  it('still reaches every building', () => {
    expect(routes.filter(({ route }) => !route).map(({ poi }) => poi.name)).toEqual([]);
  });

  it('never walks through a closed area', () => {
    const through = routes.flatMap(({ poi, route }) =>
      route!.path.slice(1).flatMap((b, i) => {
        const a = route!.path[i];
        const steps = Math.ceil(distanceMeters(a, b) / 2);
        return Array.from({ length: Math.max(0, steps - 1) }, (_, k) => (k + 1) / steps)
          .map((t) => ({ lat: a.lat + t * (b.lat - a.lat), lng: a.lng + t * (b.lng - a.lng) }))
          .flatMap((p) => CLOSURES.filter(({ area }) => isInside(p, area)).map(({ name }) => `${poi.name}: ${name}`));
      })
    );
    expect([...new Set(through)]).toEqual([]);
  });

  it('has a real date to look at each closure again', () => {
    for (const { checkBy } of CLOSURES) expect(new Date(`${checkBy}T00:00:00Z`).toISOString().slice(0, 10)).toBe(checkBy);
  });

  // Goes with the University Center's closure: delete the two together.
  it('reaches rooms in the open half of the University Center and none in the closed half', () => {
    const id = 'student-university-center';
    const part = closedPartOf(id)!;
    const inside = extendGraph(graph, uc.nodes, openHallways(id, uc.nodes, uc.edges));
    const rooms = uc.nodes.filter((node) => node.room);
    const reached = new Set(rooms.filter((node) => findRoute(inside, first.coordinate, node.coordinate, { toNodeId: node.id })));
    const [shut, open] = [rooms.filter((node) => part.has(node.coordinate)), rooms.filter((node) => !part.has(node.coordinate))];
    expect(shut.filter((node) => reached.has(node))).toEqual([]);
    expect(open.filter((node) => reached.has(node)).length / open.length).toBeGreaterThan(0.98);
  });
});
