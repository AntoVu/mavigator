import { distanceMeters, metersPerDegreeLatitude, metersPerDegreeLongitude } from '@/routing/geo';
import type { Coordinate, MapEdge, MapNode } from '@/types/map';

/**
 * The walkable graph, in the shape a search wants to read it.
 *
 * The stored data lists each edge once, from one node to another, but a sidewalk is walkable
 * both ways -- so building the graph records each edge under both of its endpoints.
 *
 * Nodes and steps are numbered and their numbers kept in typed arrays (`index`): a search then
 * reads flat memory instead of hashing string ids, which is most of what made it slow.
 */

/** One move away from a node: which edge you take and where you end up. */
export type GraphStep = {
  edgeId: string;
  toNodeId: string;
  distanceMeters: number;
  /** What the search pays for it: `MapEdge.costMeters`, else its length. */
  costMeters: number;
  /** Staff only (a keycard door): skipped unless staff-only paths are allowed. */
  restricted?: true;
};

/** The graph by number. A node's steps are a linked list: `firstStep[node]`, then `nextStep[step]`, -1 at the end. */
export type GraphIndex = {
  nodes: MapNode[];
  numberOf: Map<string, number>;
  firstStep: Int32Array;
  lastStep: Int32Array;
  /** 1 where every step leads to one same neighbor (or there are none). */
  deadEnd: Uint8Array;
  stepCount: number;
  nextStep: Int32Array;
  stepTo: Int32Array;
  stepMeters: Float64Array;
  stepCost: Float64Array;
  /** 1 for a staff-only step. */
  stepStaff: Uint8Array;
  stepEdge: MapEdge[];
};

export type WalkGraph = {
  nodeById: Map<string, MapNode>;
  edgeById: Map<string, MapEdge>;
  /** A building's POI id -> its entrance node ids, so routes can end at a door (or beside a building with none mapped). */
  entrancesByPoiId: Map<string, string[]>;
  index: GraphIndex;
  /** Edges with an end that isn't in the graph (yet): a door into a building not loaded. */
  dangling: MapEdge[];
};

/**
 * How far from the graph a start or destination may sit and still be routable. Every building
 * and lot on the map is within 80 m of a walkway (there is a test for that), so this only
 * needs to be generous enough to cover a dropped pin in the middle of a field.
 */
export const DEFAULT_SNAP_METERS = 150;

/** Across a parking lot costs this much more than along a path, so a sidewalk that is as short still wins. */
export const LOT_COST = 1.1;

const EMPTY: WalkGraph = {
  nodeById: new Map(),
  edgeById: new Map(),
  entrancesByPoiId: new Map(),
  dangling: [],
  index: {
    nodes: [],
    numberOf: new Map(),
    firstStep: new Int32Array(0),
    lastStep: new Int32Array(0),
    deadEnd: new Uint8Array(0),
    stepCount: 0,
    nextStep: new Int32Array(0),
    stepTo: new Int32Array(0),
    stepMeters: new Float64Array(0),
    stepCost: new Float64Array(0),
    stepStaff: new Uint8Array(0),
    stepEdge: [],
  },
};

export function buildGraph(nodes: MapNode[], edges: MapEdge[]): WalkGraph {
  return extendGraph(EMPTY, nodes, edges);
}

type NumberArray = Int32Array | Uint8Array | Float64Array;
function grown<T extends NumberArray>(old: T, length: number): T {
  const next = new (old.constructor as new (length: number) => T)(length);
  next.set(old as never);
  return next;
}

/**
 * The graph with more nodes and edges in it (a building's insides, as they load). `graph` is left as
 * it was: screens compare graphs by identity. Edges already in it are skipped, since a door between
 * two buildings is in both their files.
 */
export function extendGraph(graph: WalkGraph, nodes: MapNode[], edges: MapEdge[]): WalkGraph {
  const old = graph.index;
  const nodeById = new Map(graph.nodeById);
  const edgeById = new Map(graph.edgeById);
  const numberOf = new Map(old.numberOf);
  const allNodes = old.nodes.slice();
  for (const node of nodes) {
    nodeById.set(node.id, node);
    if (numberOf.has(node.id)) continue;
    numberOf.set(node.id, allNodes.length);
    allNodes.push(node);
  }

  const maxSteps = old.stepCount + (graph.dangling.length + edges.length) * 2;
  const firstStep = grown(old.firstStep, allNodes.length).fill(-1, old.nodes.length);
  const lastStep = grown(old.lastStep, allNodes.length).fill(-1, old.nodes.length);
  const nextStep = grown(old.nextStep, maxSteps);
  const stepTo = grown(old.stepTo, maxSteps);
  const stepMeters = grown(old.stepMeters, maxSteps);
  const stepCost = grown(old.stepCost, maxSteps);
  const stepStaff = grown(old.stepStaff, maxSteps);
  const stepEdge = old.stepEdge.slice();
  let stepCount = old.stepCount;
  // A door may be one-way (`none`) or keycard-only (`staff`) in either direction.
  const addStep = (from: number, to: number, edge: MapEdge, rule?: 'staff' | 'none') => {
    if (rule === 'none') return;
    const step = stepCount++;
    nextStep[step] = -1;
    stepTo[step] = to;
    stepMeters[step] = edge.distanceMeters;
    stepCost[step] = edge.costMeters ?? edge.distanceMeters * (edge.area && !allNodes[from].level ? LOT_COST : 1);
    stepStaff[step] = rule === 'staff' ? 1 : 0;
    stepEdge[step] = edge;
    if (firstStep[from] === -1) firstStep[from] = step;
    else nextStep[lastStep[from]] = step;
    lastStep[from] = step;
  };

  const dangling: MapEdge[] = [];
  const connect = (edge: MapEdge) => {
    if (!edge.walkable) return;
    const from = numberOf.get(edge.fromNodeId);
    const to = numberOf.get(edge.toNodeId);
    // An edge is only usable when both of its ends are real nodes we can stand on.
    if (from === undefined || to === undefined) {
      dangling.push(edge);
      return;
    }
    addStep(from, to, edge, edge.access?.forward);
    addStep(to, from, edge, edge.access?.backward);
  };
  graph.dangling.forEach(connect);
  for (const edge of edges) {
    if (edgeById.has(edge.id)) continue;
    edgeById.set(edge.id, edge);
    connect(edge);
  }

  const deadEnd = new Uint8Array(allNodes.length);
  for (let node = 0; node < deadEnd.length; node++) {
    const first = firstStep[node];
    let alone = 1;
    for (let step = first; step !== -1 && alone; step = nextStep[step]) if (stepTo[step] !== stepTo[first]) alone = 0;
    deadEnd[node] = alone;
  }

  const entrancesByPoiId = new Map<string, string[]>();
  for (let i = 0; i < allNodes.length; i++) {
    const { entranceOf, id } = allNodes[i];
    if (!entranceOf || firstStep[i] === -1) continue;
    const doors = entrancesByPoiId.get(entranceOf);
    if (doors) doors.push(id);
    else entrancesByPoiId.set(entranceOf, [id]);
  }

  // A building whose doors nobody mapped: the paths beside it stand in for them.
  const doored = new Set(entrancesByPoiId.keys());
  allNodes.forEach(({ beside, id }, i) => {
    if (!beside || firstStep[i] === -1) return;
    for (const poiId of beside) {
      if (doored.has(poiId)) continue;
      const spots = entrancesByPoiId.get(poiId);
      if (spots) spots.push(id);
      else entrancesByPoiId.set(poiId, [id]);
    }
  });

  return {
    nodeById,
    edgeById,
    entrancesByPoiId,
    dangling,
    index: { nodes: allNodes, numberOf, firstStep, lastStep, deadEnd, stepCount, nextStep, stepTo, stepMeters, stepCost, stepStaff, stepEdge },
  };
}

/** One step as an object, for a caller's `edgeCost` and for tests; the search itself reads the arrays. */
export function stepAt({ nodes, stepEdge, stepTo, stepMeters, stepCost, stepStaff }: GraphIndex, step: number): GraphStep {
  return {
    edgeId: stepEdge[step].id,
    toNodeId: nodes[stepTo[step]].id,
    distanceMeters: stepMeters[step],
    costMeters: stepCost[step],
    ...(stepStaff[step] && { restricted: true as const }),
  };
}

export function neighborsOf(graph: WalkGraph, nodeId: string): GraphStep[] {
  const { index } = graph;
  const node = index.numberOf.get(nodeId);
  const steps: GraphStep[] = [];
  if (node === undefined) return steps;
  for (let step = index.firstStep[node]; step !== -1; step = index.nextStep[step]) steps.push(stepAt(index, step));
  return steps;
}

export type SnapResult = {
  nodeId: string;
  /** How far the walk from the given coordinate onto the graph is. */
  distanceMeters: number;
};

/** The outdoor nodes with a way out, and the outdoor sidewalks, flattened to meters for scanning. */
type Outdoors = {
  originLat: number;
  originLng: number;
  metersLat: number;
  metersLng: number;
  nodeNumber: Int32Array;
  nodeX: Float64Array;
  nodeY: Float64Array;
  /** Sidewalk pieces, end to end: piece i runs from (ax, ay) to (bx, by), `at` meters into `edge`. */
  ax: Float64Array;
  ay: Float64Array;
  bx: Float64Array;
  by: Float64Array;
  at: Float64Array;
  edge: MapEdge[];
};
const outdoorsOf = new WeakMap<WalkGraph, Outdoors>();

/** An edge's shape in its stored direction. */
export function edgeShape(graph: WalkGraph, edge: MapEdge): Coordinate[] {
  return edge.path ?? [graph.nodeById.get(edge.fromNodeId)!.coordinate, graph.nodeById.get(edge.toNodeId)!.coordinate];
}

function outdoors(graph: WalkGraph): Outdoors {
  const known = outdoorsOf.get(graph);
  if (known) return known;
  const { nodes, firstStep, stepEdge, stepCount } = graph.index;
  const origin = nodes[0]?.coordinate ?? { lat: 0, lng: 0 };
  const metersLat = metersPerDegreeLatitude();
  const metersLng = metersPerDegreeLongitude(origin.lat);
  const x = (c: Coordinate) => (c.lng - origin.lng) * metersLng;
  const y = (c: Coordinate) => (c.lat - origin.lat) * metersLat;

  const numbers: number[] = [];
  nodes.forEach((node, i) => {
    if (node.level === undefined && firstStep[i] !== -1) numbers.push(i);
  });
  const pieces: number[] = [];
  const edge: MapEdge[] = [];
  let last: MapEdge | undefined;
  for (let step = 0; step < stepCount; step++) {
    const current = stepEdge[step];
    // Both ways along an edge are added together, so its second step is the next one.
    if (current === last) continue;
    last = current;
    if (graph.nodeById.get(current.fromNodeId)!.level !== undefined || graph.nodeById.get(current.toNodeId)!.level !== undefined) continue;
    const shape = edgeShape(graph, current);
    let at = 0;
    for (let i = 0; i + 1 < shape.length; i++) {
      const piece = [x(shape[i]), y(shape[i]), x(shape[i + 1]), y(shape[i + 1])];
      pieces.push(...piece, at);
      edge.push(current);
      at += Math.hypot(piece[2] - piece[0], piece[3] - piece[1]);
    }
  }
  const column = (k: number) => Float64Array.from(edge, (_, i) => pieces[i * 5 + k]);
  const result: Outdoors = {
    originLat: origin.lat,
    originLng: origin.lng,
    metersLat,
    metersLng,
    nodeNumber: Int32Array.from(numbers),
    nodeX: Float64Array.from(numbers, (i) => x(nodes[i].coordinate)),
    nodeY: Float64Array.from(numbers, (i) => y(nodes[i].coordinate)),
    ax: column(0),
    ay: column(1),
    bx: column(2),
    by: column(3),
    at: column(4),
    edge,
  };
  outdoorsOf.set(graph, result);
  return result;
}

/**
 * Finds the nearest node a route could actually start from.
 *
 * Nodes with no edges are skipped: they are closer to nothing useful, and snapping to one
 * would hand the search a start it can never leave. Indoor nodes are skipped too: a GPS fix or
 * a start point is outdoors, and a hallway node under it could be on any floor. Indoor nodes
 * are reached through the entrances instead.
 */
export function snapToGraph(
  graph: WalkGraph,
  coordinate: Coordinate,
  maxMeters: number = DEFAULT_SNAP_METERS
): SnapResult | null {
  const { originLat, originLng, metersLat, metersLng, nodeNumber, nodeX, nodeY } = outdoors(graph);
  const x = (coordinate.lng - originLng) * metersLng;
  const y = (coordinate.lat - originLat) * metersLat;
  let nearest = Infinity;
  for (let i = 0; i < nodeX.length; i++) {
    const squared = (nodeX[i] - x) ** 2 + (nodeY[i] - y) ** 2;
    if (squared < nearest) nearest = squared;
  }
  // The flat scan is a hair off the real distance, so measure everything about as near properly.
  const about = (Math.sqrt(nearest) * 1.002 + 0.05) ** 2;
  let best: SnapResult | null = null;
  for (let i = 0; i < nodeX.length; i++) {
    if ((nodeX[i] - x) ** 2 + (nodeY[i] - y) ** 2 > about) continue;
    const node = graph.index.nodes[nodeNumber[i]];
    const distance = distanceMeters(coordinate, node.coordinate);
    if (distance <= maxMeters && (!best || distance < best.distanceMeters)) best = { nodeId: node.id, distanceMeters: distance };
  }
  return best;
}

export type SidewalkSnap = {
  edge: MapEdge;
  /** The nearest point on the sidewalk itself. */
  coordinate: Coordinate;
  /** How far the walk from the given coordinate onto the sidewalk is. */
  distanceMeters: number;
  /** How far along the edge, 0 at `fromNodeId` to 1 at `toNodeId`, and which piece of its shape that is on. */
  fraction: number;
  piece: number;
};

/**
 * The nearest point on any sidewalk, for someone standing somewhere along one. `snapToGraph` only
 * knows junctions, which on this campus are up to 510 m apart: halfway down a long path it picks one
 * end, often the end just left, and the route then says to walk back to it first.
 */
export function snapToSidewalk(
  graph: WalkGraph,
  coordinate: Coordinate,
  maxMeters: number = DEFAULT_SNAP_METERS
): SidewalkSnap | null {
  const { originLat, originLng, metersLat, metersLng, ax, ay, bx, by, at, edge } = outdoors(graph);
  const x = (coordinate.lng - originLng) * metersLng;
  const y = (coordinate.lat - originLat) * metersLat;
  let best = -1;
  let bestSquared = maxMeters * maxMeters;
  let bestT = 0;
  for (let i = 0; i < ax.length; i++) {
    const dx = bx[i] - ax[i];
    const dy = by[i] - ay[i];
    const length = dx * dx + dy * dy;
    let t = length === 0 ? 0 : ((x - ax[i]) * dx + (y - ay[i]) * dy) / length;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const squared = (ax[i] + t * dx - x) ** 2 + (ay[i] + t * dy - y) ** 2;
    if (squared < bestSquared) {
      best = i;
      bestSquared = squared;
      bestT = t;
    }
  }
  if (best === -1) return null;

  let first = best;
  while (first > 0 && edge[first - 1] === edge[best]) first--;
  let last = best;
  while (last + 1 < edge.length && edge[last + 1] === edge[best]) last++;
  const length = (i: number) => Math.hypot(bx[i] - ax[i], by[i] - ay[i]);
  const total = at[last] + length(last);
  return {
    edge: edge[best],
    coordinate: {
      lat: originLat + (ay[best] + bestT * (by[best] - ay[best])) / metersLat,
      lng: originLng + (ax[best] + bestT * (bx[best] - ax[best])) / metersLng,
    },
    distanceMeters: Math.sqrt(bestSquared),
    fraction: total === 0 ? 0 : (at[best] + bestT * length(best)) / total,
    piece: best - first,
  };
}
