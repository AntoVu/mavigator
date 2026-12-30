import { joinPaths, type JoinInput } from '../join';

// Meters from the corner of a small made-up campus, so the drawings below read as plain distances.
const LAT = 1 / 110_900;
const LNG = 1 / (111_320 * Math.cos((32.73 * Math.PI) / 180));
const at = (x: number, y: number) => ({ lat: 32.73 + y * LAT, lng: -97.11 + x * LNG });
type XY = [number, number];

function campus(lines: Record<string, XY[]>, rest: Partial<{ [K in 'solids' | 'lots' | 'barriers' | 'quiet']: XY[][] }> & { doors?: string[] } = {}): JoinInput {
  const nodes = new Map<string, ReturnType<typeof at>>();
  const idOf = ([x, y]: XY) => {
    const id = `${x},${y}`;
    nodes.set(id, at(x, y));
    return id;
  };
  const edges = Object.entries(lines).map(([id, points]) => ({
    id,
    fromNodeId: idOf(points[0]),
    toNodeId: idOf(points[points.length - 1]),
    distanceMeters: points.slice(1).reduce((sum, [x, y], i) => sum + Math.hypot(x - points[i][0], y - points[i][1]), 0),
    path: points.map(([x, y]) => at(x, y)),
  }));
  const shapes = (list?: XY[][]) => (list ?? []).map((points) => points.map(([x, y]) => at(x, y)));
  return {
    nodes: [...nodes].map(([id, coordinate]) => ({ id, coordinate })),
    edges,
    doorIds: new Set(rest.doors),
    solids: shapes(rest.solids),
    lots: shapes(rest.lots),
    barriers: shapes(rest.barriers),
    quiet: shapes(rest.quiet),
  };
}

/** The shortest walk between two of the input's nodes, or Infinity. */
function walk({ nodes, edges }: ReturnType<typeof joinPaths>, from: string, to: string): number {
  const best = new Map(nodes.map((node) => [node.id, node.id === from ? 0 : Infinity]));
  for (let round = 0; round < nodes.length; round++) {
    for (const { fromNodeId: a, toNodeId: b, distanceMeters } of edges) {
      best.set(b, Math.min(best.get(b)!, best.get(a)! + distanceMeters));
      best.set(a, Math.min(best.get(a)!, best.get(b)! + distanceMeters));
    }
  }
  return best.get(to)!;
}
const box = (x0: number, y0: number, x1: number, y1: number): XY[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

describe('gaps', () => {
  // A sidewalk along the bottom and a path coming down that stops 8 m short of it.
  const stub = { sidewalk: [[0, 0], [100, 0]] as XY[], path: [[50, 60], [50, 8]] as XY[] };

  it('joins a path that ends just short of another, partway along it', () => {
    const joined = joinPaths(campus(stub));
    expect(joined.gaps).toBe(1);
    expect(walk(joined, '50,60', '0,0')).toBeCloseTo(110, 0);
  });

  it('keeps the length of the path it splits', () => {
    expect(walk(joinPaths(campus(stub)), '0,0', '100,0')).toBeCloseTo(100, 1);
  });

  it.each([
    ['a wall', { solids: [box(40, 2, 60, 6)] }],
    ['a street or the creek', { barriers: [[[0, 4], [100, 4]] as XY[]] }],
  ])('leaves it when %s is in the way', (_what, blocked) => {
    expect(joinPaths(campus(stub, blocked)).gaps).toBe(0);
  });

  it('leaves paths too far apart to be one', () => {
    expect(joinPaths(campus({ ...stub, path: [[50, 60], [50, 20]] })).gaps).toBe(0);
  });

  // A lane coming down to a street, and a sidewalk 8 m across it that only meets the street 100 m along.
  const street: Record<string, XY[]> = {
    west: [[-100, 0], [50, 0]],
    east: [[50, 0], [150, 0]],
    lane: [[50, 60], [50, 0]],
    corner: [[150, 0], [150, -8]],
    sidewalk: [[150, -8], [0, -8]],
    further: [[0, -8], [-100, -8]],
    end: [[-100, 0], [-100, -8]],
  };

  it('crosses a quiet street where a lane comes out on it', () => {
    const quiet = [[[-100, 0], [150, 0]] as XY[]];
    expect(walk(joinPaths(campus(street, { quiet, barriers: quiet })), '50,60', '0,-8')).toBeCloseTo(118, 0);
  });

  it('leaves a busy street to its crossings', () => {
    expect(walk(joinPaths(campus(street, { barriers: [[[-100, 0], [150, 0]]] })), '50,60', '0,-8')).toBeGreaterThan(300);
  });
});

describe('parking lots', () => {
  // Sidewalks round three sides of a 100 m lot: end to end is 300 m, straight across is 104.
  const around = { ring: [[0, 0], [0, 100], [104, 100], [104, 0]] as XY[] };
  const lot = [box(4, -2, 100, 96)];

  it('can be walked across', () => {
    const joined = joinPaths(campus(around, { lots: lot }));
    expect(walk(joined, '0,0', '104,0')).toBeLessThan(104 * 1.25);
    expect(joined.edges.some((edge) => edge.area)).toBe(true);
  });

  it('are gone round when closed, and when a building fills them', () => {
    expect(walk(joinPaths(campus(around)), '0,0', '104,0')).toBeCloseTo(304, 0);
    expect(walk(joinPaths(campus(around, { lots: lot, solids: [box(10, -20, 90, 90)] })), '0,0', '104,0')).toBeGreaterThan(250);
  });
});

describe('doors', () => {
  // A building with a door on its south side, joined to a corner behind it: through the building.
  const lines = { north: [[0, 40], [50, 40], [100, 40]] as XY[], more: [[50, 40], [50, 60]] as XY[], south: [[0, -6], [100, -6]] as XY[], west: [[0, 40], [0, -6]] as XY[], door: [[50, 0], [50, 40]] as XY[] };
  const inside = { solids: [box(30, 0, 70, 30)], doors: ['50,0'] };

  it('opens onto the path in front, not through the building to one behind', () => {
    // `north` is two edges, so the old link's far end is a junction that stays joined without it.
    const { north, ...rest } = lines;
    const joined = joinPaths(campus({ ...rest, a: [north[0], north[1]], b: [north[1], north[2]] }, inside));
    expect(joined.doors).toBe(1);
    expect(joined.edges.some((edge) => edge.id === 'door')).toBe(false);
    expect(walk(joined, '50,0', '0,-6')).toBeCloseTo(56, 0);
  });
});

describe('buildings with no mapped doors', () => {
  it('are reached from the paths on every side, but not across a street', () => {
    const lines = { south: [[0, -10], [100, -10]] as XY[], north: [[0, 40], [100, 40]] as XY[], side: [[0, -10], [0, 40]] as XY[] };
    const hall = { id: 'hall', outlines: [box(40, 0, 60, 30).map(([x, y]) => at(x, y))] };
    const from = (barriers: XY[][]) => {
      const { beside, nodes } = joinPaths({ ...campus(lines, { barriers }), doorless: [hall] });
      return nodes.filter((node) => beside.get(node.id)?.includes('hall')).map((node) => (node.coordinate.lat > at(0, 15).lat ? 'north' : 'south'));
    };
    expect(new Set(from([]))).toEqual(new Set(['north', 'south']));
    expect(new Set(from([[[0, 35], [100, 35]]]))).toEqual(new Set(['south']));
  });
});

it('names what it adds so it can never collide with what was there', () => {
  const joined = joinPaths(campus({ a: [[0, 0], [100, 0]], b: [[50, 60], [50, 8]] }));
  const ids = joined.edges.map((edge) => edge.id);
  expect(new Set(ids).size).toBe(ids.length);
  expect(joined.nodes.filter((node) => node.id.startsWith('j'))).toHaveLength(1);
});
