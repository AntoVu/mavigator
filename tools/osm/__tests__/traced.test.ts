import { closuresDue, reach } from '../check-map';
import { addTraced, type TracedInput } from '../traced';

// Meters from the corner of a small made-up campus.
const LAT = 1 / 110_900;
const LNG = 1 / (111_320 * Math.cos((32.73 * Math.PI) / 180));
type XY = [number, number];
const at = ([x, y]: XY) => ({ lat: 32.73 + y * LAT, lng: -97.11 + x * LNG });
const meters = ({ lat, lng }: { lat: number; lng: number }): XY => [Math.round((lng + 97.11) / LNG), Math.round((lat - 32.73) / LAT)];

/** One sidewalk along the bottom, 100 m long. */
const sidewalk = {
  nodes: [
    { id: 'n0', coordinate: at([0, 0]) },
    { id: 'n1', coordinate: at([100, 0]) },
  ],
  edges: [{ id: 'e0', fromNodeId: 'n0', toNodeId: 'n1', distanceMeters: 100, path: [at([0, 0]), at([100, 0])] }],
};
const add = (rest: Partial<TracedInput>) => addTraced({ ...sidewalk, paths: [], ...rest });
const line = (...points: XY[]) => points.map(at);
/** The nodes joined to the node at a spot. */
const from = (result: ReturnType<typeof addTraced>, spot: XY) => {
  const place = new Map(result.nodes.map((node) => [node.id, meters(node.coordinate).join()]));
  return result.edges
    .flatMap(({ fromNodeId: a, toNodeId: b }) => [[place.get(a), place.get(b)], [place.get(b), place.get(a)]])
    .filter(([a]) => a === spot.join())
    .map(([, b]) => b)
    .sort();
};

describe('addTraced', () => {
  it('changes nothing with nothing to add', () => {
    const result = add({});
    expect(result.nodes).toEqual(sidewalk.nodes);
    expect(result.edges).toEqual(sidewalk.edges);
  });

  it('joins a traced path to the path it crosses, and keeps the length of both', () => {
    const result = add({ paths: [line([40, -30], [40, 50])] });
    expect(from(result, [40, 0])).toEqual(['0,0', '100,0', '40,-30', '40,50']);
    expect(result.edges.reduce((sum, edge) => sum + edge.distanceMeters, 0)).toBeCloseTo(180, 0);
  });

  it('joins one that starts on another path, and two traced paths that share an end', () => {
    const result = add({ paths: [line([40, 0], [40, 50]), line([40, 50], [80, 50])] });
    expect(from(result, [40, 0])).toEqual(['0,0', '100,0', '40,50']);
    expect(from(result, [40, 50])).toEqual(['40,0', '80,50']);
  });

  it('leaves out a path the map already has', () => {
    const result = add({ paths: [line([10, 2], [90, 2])] });
    expect(result.known).toEqual([0]);
    expect(result.edges).toEqual(sidewalk.edges);
  });

  it('drops a path that is gone, and only that one', () => {
    expect(add({ gone: [line([20, 1], [80, 1])] }).edges).toEqual([]);
    expect(add({ gone: [line([20, 1], [80, 30])] }).edges).toHaveLength(1);
  });

  it('ties a door to the nearest path', () => {
    const result = add({ doors: [{ poiId: 'hall', at: at([60, 12]) }] });
    expect([...result.entranceOf.values()]).toEqual(['hall']);
    expect(from(result, [60, 12])).toEqual(['60,0']);
  });

  it('cuts a path where it goes into a closed area and where it comes out', () => {
    const result = add({ seams: [line([30, -10], [60, -10], [60, 10], [30, 10])] });
    expect(from(result, [30, 0])).toEqual(['0,0', '60,0']);
    expect(from(result, [60, 0])).toEqual(['100,0', '30,0']);
  });
});

describe('check:map', () => {
  it('lists the closures whose date has come', () => {
    const closures = [{ checkBy: '2027-01-19' }, { checkBy: '2027-05-15' }];
    expect(closuresDue(closures, new Date('2027-01-18T12:00:00'))).toEqual([]);
    expect(closuresDue(closures, new Date('2027-01-19T12:00:00'))).toEqual([closures[0]]);
  });

  it('tells a building with no door from one with no path at all', () => {
    const poi = (id: string, category = 'academic') => ({ id, name: id, category, footprints: [[]] });
    const nodes = [{ entranceOf: 'a' }, { beside: ['b'] }];
    expect(reach([poi('a'), poi('b'), poi('c'), poi('field', 'outdoor')], nodes)).toEqual({ noDoors: ['b'], unreachable: ['c'] });
  });
});
