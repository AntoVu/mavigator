import { shortestPath, type SearchOptions, type SearchStart } from '@/routing/dijkstra';
import { isShut } from '@/routing/closures';
import { etaMinutes, type TravelMode } from '@/routing/eta';
import { distanceMeters, metersPerDegreeLatitude, metersPerDegreeLongitude } from '@/routing/geo';
import { edgeShape, snapToGraph, snapToSidewalk, stepAt, type WalkGraph } from '@/routing/graph';
import type { Coordinate, MapEdge, MapNode, Route } from '@/types/map';

/** A Route plus the line to draw for it. */
export type RoutePlan = Route & {
  /**
   * Every point of the drawn line, from where the user actually is to where they are going.
   * Longer than `nodeIds`, because it includes each edge's bends and the walk on and off the
   * path at either end.
   */
  path: Coordinate[];
  /**
   * The graph node at each point of `path`, or undefined between nodes (a sidewalk's bends) and
   * at an off-graph start. Same length as `path`. It is how the screen knows which points are
   * indoors and on which floor; both ends of a staircase may share a coordinate but not a node.
   */
  pathNodes: (MapNode | undefined)[];
  /** The sidewalk the walk starts partway along (`fromSidewalk`); not in `edgeIds`, which run node to node. */
  startEdgeId?: string;
};

export type RouteOptions = SearchOptions & {
  mode?: TravelMode;
  /** How far from the graph either end may be; see DEFAULT_SNAP_METERS. */
  maxSnapMeters?: number;
  /**
   * End exactly at this node instead of snapping `to` onto the graph. Needed for a room: snapping
   * deliberately skips indoor nodes, so a door can only be reached by naming it.
   */
  toNodeId?: string;
  /** End at whichever of these nodes is nearest by path (the nearest vending machine...); `to` is unused. */
  toNodeIds?: string[];
  /** Start exactly at this node, the same way: how a route begins inside a room. */
  fromNodeId?: string;
  /** End at this building's nearest door by path, when it has entrances on the map. */
  toPoiId?: string;
  /** Start at this building's nearest door by path, when it has entrances on the map. */
  fromPoiId?: string;
  /**
   * Join the nearest sidewalk where you stand rather than at its nearest junction, for a start that
   * is someone's own position. See snapToSidewalk.
   */
  fromSidewalk?: boolean;
};

/** An edge's shape, oriented so it runs away from `fromNodeId`. */
function orientedShape(edge: MapEdge, fromNodeId: string, graph: WalkGraph): Coordinate[] {
  const shape = edgeShape(graph, edge);
  // Edges are stored one way round but walked in both, so reverse the shape when going against
  // the stored direction -- otherwise the drawn line doubles back on itself.
  return edge.fromNodeId === fromNodeId ? shape : [...shape].reverse();
}

const samePoint = (a: Coordinate, b: Coordinate) => a.lat === b.lat && a.lng === b.lng;

/** A start partway along a sidewalk: what reaching each end costs, and the line drawn to get there. */
function startOnSidewalk(graph: WalkGraph, from: Coordinate, options: SearchOptions, maxMeters?: number) {
  const snap = snapToSidewalk(graph, from, maxMeters);
  if (!snap) return null;
  const { index } = graph;
  const shape = edgeShape(graph, snap.edge);
  const starts: SearchStart[] = [];
  const lines = new Map<string, Coordinate[]>();
  const toward = (fromId: string, toId: string, share: number, line: Coordinate[]) => {
    // Only the ways this edge may be walked: a one-way or staff door keeps its rule.
    for (let step = index.firstStep[index.numberOf.get(fromId)!]; step !== -1; step = index.nextStep[step]) {
      if (index.stepEdge[step] !== snap.edge || index.nodes[index.stepTo[step]].id !== toId) continue;
      if (index.stepStaff[step] === 1 && !options.allowRestricted) return;
      const cost = options.edgeCost ? options.edgeCost(stepAt(index, step)) : index.stepCost[step];
      starts.push({ nodeId: toId, meters: snap.edge.distanceMeters * share, cost: cost * share });
      lines.set(toId, [snap.coordinate, ...line]);
      return;
    }
  };
  toward(snap.edge.fromNodeId, snap.edge.toNodeId, 1 - snap.fraction, shape.slice(snap.piece + 1));
  toward(snap.edge.toNodeId, snap.edge.fromNodeId, snap.fraction, shape.slice(0, snap.piece + 1).reverse());
  return { starts, lines, distanceMeters: snap.distanceMeters, edgeId: snap.edge.id };
}

/** How far a straight walk across a lot may leave the links it stands for: less than their spacing (tools/osm/join.ts). */
const STRAIGHTEN_METERS = 7;

/**
 * Walks straight across open ground. A parking lot is crossed over a web of links from one row to the next;
 * nobody walks that zigzag, so each stretch of them is pulled tight, in the drawn line and in the distance.
 * Edits `line` and `lineNodes`; returns the meters saved.
 */
function straightenAcross(line: Coordinate[], lineNodes: (MapNode | undefined)[], open: boolean[], nodeIds: string[], graph: WalkGraph): number {
  let saved = 0;
  // From the end, so earlier places in `line` keep their numbers.
  for (let last = open.length; last > 0; last--) {
    if (!open[last - 1]) continue;
    let first = last;
    while (first > 0 && open[first - 1]) first--;
    const from = lineNodes.indexOf(graph.nodeById.get(nodeIds[first]));
    const to = lineNodes.lastIndexOf(graph.nodeById.get(nodeIds[last]));
    const run = nodeIds.slice(first, last + 1);
    last = first + 1;
    if (from < 0 || to - from !== run.length - 1 || run.length < 3) continue;
    const points = line.slice(from, to + 1);
    const kept = pullTight(points);
    const walked = (path: Coordinate[]) => path.slice(1).reduce((sum, p, i) => sum + distanceMeters(path[i], p), 0);
    const tight = kept.map((i) => points[i]);
    // Part of a lot can be fenced off: the links go around it, and so does the walk.
    if (isShut(tight)) continue;
    saved += walked(points) - walked(tight);
    const nodes = kept.map((i) => lineNodes[from + i]);
    line.splice(from, points.length, ...tight);
    lineNodes.splice(from, points.length, ...nodes);
  }
  return saved;
}

/** Which points a line needs to stay within STRAIGHTEN_METERS of itself (Douglas-Peucker). */
function pullTight(points: Coordinate[]): number[] {
  const metersLat = metersPerDegreeLatitude();
  const metersLng = metersPerDegreeLongitude(points[0].lat);
  const flat = points.map((p) => ({ x: (p.lng - points[0].lng) * metersLng, y: (p.lat - points[0].lat) * metersLat }));
  const keep = (first: number, last: number): number[] => {
    const [a, b] = [flat[first], flat[last]];
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const length2 = dx * dx + dy * dy;
    let worst = first;
    let most = STRAIGHTEN_METERS;
    for (let i = first + 1; i < last; i++) {
      const t = length2 === 0 ? 0 : Math.max(0, Math.min(1, ((flat[i].x - a.x) * dx + (flat[i].y - a.y) * dy) / length2));
      const off = Math.hypot(flat[i].x - a.x - t * dx, flat[i].y - a.y - t * dy);
      if (off > most) [worst, most] = [i, off];
    }
    return worst === first ? [first] : [...keep(first, worst), ...keep(worst, last)];
  };
  return [...keep(0, points.length - 1), points.length - 1];
}

/**
 * Plans a walk between two coordinates.
 *
 * Neither end is usually on the graph -- a building's center sits inside the building -- so
 * both snap to the nearest walkway node, and the walk on and off the path counts toward the
 * distance. A building named by `toPoiId`/`fromPoiId` uses its doors instead, so the route
 * doesn't wrap around it to reach the center. Returns null when either end is too far from any
 * walkway, or when no route joins them.
 */
export function findRoute(
  graph: WalkGraph,
  from: Coordinate,
  to: Coordinate,
  options: RouteOptions = {}
): RoutePlan | null {
  const { mode = 'walking', maxSnapMeters, toNodeId, toNodeIds, fromNodeId, toPoiId, fromPoiId, fromSidewalk, allowRestricted, edgeCost } = options;

  const target = toNodeId ? graph.nodeById.get(toNodeId) : undefined;
  if (toNodeId && !target) return null;
  if (fromNodeId && !graph.nodeById.has(fromNodeId)) return null;

  const doorsOf = (poiId?: string) => (poiId ? graph.entrancesByPoiId.get(poiId) : undefined);
  // A starting node is treated like a building with one door.
  const fromDoors = fromNodeId ? [fromNodeId] : doorsOf(fromPoiId);
  const toDoors = target ? undefined : (toNodeIds ?? doorsOf(toPoiId));

  // A building's doors are the ends themselves: no walk on or off the path to count.
  const sidewalk = fromSidewalk && !fromDoors ? startOnSidewalk(graph, from, { allowRestricted, edgeCost }, maxSnapMeters) : null;
  const start = fromDoors
    ? { nodeId: fromDoors, distanceMeters: 0 }
    : sidewalk
      ? { nodeId: sidewalk.starts, distanceMeters: sidewalk.distanceMeters }
      : snapToGraph(graph, from, maxSnapMeters);
  const end = target
    ? { nodeId: target.id, distanceMeters: distanceMeters(to, target.coordinate) }
    : toDoors
      ? { nodeId: toDoors, distanceMeters: 0 }
      : snapToGraph(graph, to, maxSnapMeters);
  if (!start || !end) return null;

  const path = shortestPath(graph, start.nodeId, end.nodeId, { allowRestricted, edgeCost });
  if (!path) return null;

  const firstNode = graph.nodeById.get(path.nodeIds[0])!;
  const line: Coordinate[] = [fromDoors ? firstNode.coordinate : from];
  const lineNodes: (MapNode | undefined)[] = [fromDoors ? firstNode : undefined];
  const append = (point: Coordinate, node?: MapNode) => {
    const last = line.length - 1;
    const lastNode = lineNodes[last];
    // The same spot twice is one point, unless it is two different nodes: the two ends of a
    // staircase sit on top of each other, and dropping one would lose the floor change.
    if (samePoint(line[last], point) && (!node || !lastNode || node === lastNode)) {
      lineNodes[last] = lastNode ?? node;
      return;
    }
    line.push(point);
    lineNodes.push(node);
  };

  for (const point of sidewalk?.lines.get(path.nodeIds[0]) ?? []) append(point);

  for (let i = 0; i < path.edgeIds.length; i++) {
    const edge = graph.edgeById.get(path.edgeIds[i])!;
    const shape = orientedShape(edge, path.nodeIds[i], graph);
    shape.forEach((point, j) =>
      append(
        point,
        j === 0
          ? graph.nodeById.get(path.nodeIds[i])
          : j === shape.length - 1
            ? graph.nodeById.get(path.nodeIds[i + 1])
            : undefined
      )
    );
  }
  const openGround = path.edgeIds.map((id, i) => {
    const { area, path: bends } = graph.edgeById.get(id)!;
    return !!area && !bends && !graph.nodeById.get(path.nodeIds[i])!.level && !graph.nodeById.get(path.nodeIds[i + 1])!.level;
  });
  const savedMeters = straightenAcross(line, lineNodes, openGround, path.nodeIds, graph);
  // A route that never leaves its first node still has that node.
  if (path.edgeIds.length === 0) {
    const only = graph.nodeById.get(path.nodeIds[0])!;
    append(only.coordinate, only);
  }
  if (!toDoors) append(to);

  const totalDistanceMeters =
    start.distanceMeters + path.totalDistanceMeters - savedMeters + end.distanceMeters;

  return {
    id: `route-${path.nodeIds[0]}-${path.nodeIds[path.nodeIds.length - 1]}`,
    nodeIds: path.nodeIds,
    edgeIds: path.edgeIds,
    totalDistanceMeters,
    etaMinutes: etaMinutes(totalDistanceMeters, mode),
    path: line,
    pathNodes: lineNodes,
    ...(sidewalk && { startEdgeId: sidewalk.edgeId }),
  };
}
