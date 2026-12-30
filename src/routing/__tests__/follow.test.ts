import { at } from '@/routing/__fixtures__/indoor-graph';
import { remainingDirections, routeDirections } from '@/routing/directions';
import { followWalk, forgetWalks, progressAlong, remainingLeg } from '@/routing/follow';
import { buildGraph } from '@/routing/graph';
import { findRoute } from '@/routing/route';
import type { Coordinate, MapEdge, MapNode } from '@/types/map';

// A 400 m path north, then 200 m east to the door.
const NODES: MapNode[] = [
  { id: 'S', coordinate: at(0, 0) },
  { id: 'T', coordinate: at(400, 0) },
  { id: 'D', coordinate: at(400, 200), entranceOf: 'hall' },
  { id: 'X', coordinate: at(0, 300) },
];
const EDGES: MapEdge[] = [
  { id: 'ST', fromNodeId: 'S', toNodeId: 'T', distanceMeters: 400, walkable: true },
  { id: 'TD', fromNodeId: 'T', toNodeId: 'D', distanceMeters: 200, walkable: true },
  { id: 'SX', fromNodeId: 'S', toNodeId: 'X', distanceMeters: 300, walkable: true },
  { id: 'XD', fromNodeId: 'X', toNodeId: 'D', distanceMeters: 480, walkable: true },
];
const graph = buildGraph(NODES, EDGES);
const planFrom = (from: Coordinate) => ({ route: findRoute(graph, from, at(400, 200), { toPoiId: 'hall', fromSidewalk: true }) });

function walker() {
  const makePlan = jest.fn(planFrom);
  const inputs = ['same'];
  const go = (position: Coordinate, accuracy = 8, changed = inputs) => {
    const { plan, alongMeters } = followWalk({ key: 'hall', inputs: changed, position, accuracy, makePlan });
    const route = plan.route!;
    const steps = remainingDirections(routeDirections(route.path, { destinationName: 'the hall' }), route.path, alongMeters);
    return { left: route.totalDistanceMeters - alongMeters, texts: steps.map((step) => step.text), steps };
  };
  return { go, makePlan };
}
beforeEach(forgetWalks);

describe('following a walk', () => {
  it('counts the distance down and never sends the walker back', () => {
    const { go, makePlan } = walker();
    let last = Infinity;
    for (let north = 0; north <= 390; north += 10) {
      const { left } = go(at(north, 0));
      expect(left).toBeLessThan(last);
      expect(left).toBeCloseTo(600 - north, -1);
      last = left;
    }
    expect(makePlan).toHaveBeenCalledTimes(1);
  });

  it('says the same steps however the GPS wobbles', () => {
    const { go, makePlan } = walker();
    const first = go(at(150, 0)).texts;
    expect(first).toEqual(['Head north', 'Turn right', 'Arrive at the hall']);
    for (const [north, east] of [[158, 9], [143, -12], [150, 15], [161, -3], [139, 11]]) expect(go(at(north, east)).texts).toEqual(first);
    expect(makePlan).toHaveBeenCalledTimes(1);
  });

  it('drops a step once it is walked, and names the direction once the turn is made', () => {
    const { go } = walker();
    go(at(200, 0));
    expect(go(at(400, 4)).texts).toEqual(['Turn right', 'Arrive at the hall']);
    const later = go(at(400, 80));
    expect(later.texts).toEqual(['Head east', 'Arrive at the hall']);
    expect(later.steps[0].distanceMeters).toBeCloseTo(120, 0);
  });

  it('plans again after a real wrong turn', () => {
    const { go, makePlan } = walker();
    go(at(20, 0));
    expect(go(at(0, 120)).left).toBeCloseTo(180 + 480, -1);
    expect(makePlan).toHaveBeenCalledTimes(2);
  });

  it('plans again when what it was planned from changes', () => {
    const { go, makePlan } = walker();
    go(at(20, 0));
    go(at(30, 0), 8, ['avoid crowds']);
    expect(makePlan).toHaveBeenCalledTimes(2);
  });

  it('stays put inside the destination, where GPS wanders', () => {
    const makePlan = jest.fn(planFrom);
    const walk = (position: Coordinate, inside: boolean) =>
      followWalk({ key: 'hall', inputs: [], position, hasArrived: () => inside, makePlan });
    walk(at(390, 180), false);
    walk(at(460, 240), true);
    expect(makePlan).toHaveBeenCalledTimes(1);
  });
});

describe('progressAlong', () => {
  it('stays on the stretch being walked where a path passes near itself', () => {
    const hairpin = [at(0, 0), at(200, 0), at(200, 12), at(0, 12)];
    const nearer = at(100, 7);
    expect(progressAlong(hairpin, nearer).alongMeters).toBeGreaterThan(300);
    expect(progressAlong(hairpin, nearer, 90).alongMeters).toBeCloseTo(100, 0);
  });
});

describe('remainingLeg', () => {
  const leg = { path: [at(0, 0), at(100, 0), at(100, 50)], pathNodes: [undefined, undefined, undefined], meters: 150 };
  it('starts where the walker is', () => {
    const left = remainingLeg(leg, 40);
    expect(left.meters).toBeCloseTo(110, 0);
    expect(left.path).toHaveLength(3);
    expect(left.path[0].lat).toBeCloseTo(at(40, 0).lat, 5);
  });
  it('has nothing left past the end', () => {
    expect(remainingLeg(leg, 500).meters).toBe(0);
  });
});

describe('a start partway along a sidewalk', () => {
  it('walks on from there instead of back to the last junction', () => {
    const from = at(100, 0);
    const route = planFrom(from).route!;
    expect(route.totalDistanceMeters).toBeCloseTo(500, 0);
    // Snapped to the nearest junction, S, it was 100 m back and the whole 600 m again.
    expect(findRoute(graph, from, at(400, 200), { toPoiId: 'hall' })!.totalDistanceMeters).toBeCloseTo(700, 0);
    expect(route.startEdgeId).toBe('ST');
  });

  it('keeps to the way a one-way sidewalk goes', () => {
    const oneWay = buildGraph(NODES, EDGES.map((edge) => (edge.id === 'ST' ? { ...edge, access: { forward: 'none' as const } } : edge)));
    const route = findRoute(oneWay, at(300, 0), at(400, 200), { toPoiId: 'hall', fromSidewalk: true })!;
    expect(route.nodeIds).toEqual(['S', 'X', 'D']);
    expect(route.totalDistanceMeters).toBeCloseTo(300 + 300 + 480, 0);
  });
});
