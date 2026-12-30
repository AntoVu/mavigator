import { metersPerDegreeLatitude, metersPerDegreeLongitude } from '../../src/routing/geo.ts';
import type { Coordinate } from '../../src/types/map.ts';
import { closestPointOnSegment, type PlanarPoint, type WalkwayEdge, type WalkwayNode } from './transform.ts';

/**
 * Adds what people kept by hand to the walking map, before join.ts joins it all up:
 *
 *   paths  walkways OpenStreetMap doesn't have (src/data/traced-paths.ts). Where one crosses or touches another
 *          path they meet. One that OpenStreetMap has since added is left out, so the list can only help;
 *   gone   paths our download still has that aren't there any more, taken out;
 *   doors  ways into buildings with no indoor map (src/data/map-doors.ts), each tied to the path nearest it;
 *   seams  every path is cut where it crosses the edge of a closed area (src/data/closures.ts), so closing the
 *          area takes away only the part inside it.
 */

/** A traced path that runs this close to one already there, nearly all the way, is that path. */
const SAME_PATH_METERS = 4;
const SAME_PATH_SHARE = 0.85;
/** Closer than this, two points are one. */
const TOUCH_METERS = 1.5;
/** How far a door may be from the path it opens onto. */
const DOOR_REACH_METERS = 40;

export type TracedInput = {
  nodes: WalkwayNode[];
  edges: WalkwayEdge[];
  paths: Coordinate[][];
  /** Points on paths that are gone: a path that passes all the points of one is dropped. */
  gone?: Coordinate[][];
  doors?: { poiId: string; at: Coordinate }[];
  /** Outlines paths are cut along. */
  seams?: Coordinate[][];
};
export type TracedResult = {
  nodes: WalkwayNode[];
  edges: WalkwayEdge[];
  /** New door node id -> the building it opens into. */
  entranceOf: Map<string, string>;
  added: number;
  /** Paths left out because the map has them, by their place in `paths`. */
  known: number[];
};

type P = PlanarPoint;
type Line = { id: string; points: P[]; at: number[]; length: number; stretch: number; stops: { at: number; node: number }[]; path?: Coordinate[] };

const distance = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y);
const cross = (o: P, a: P, b: P) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
const along = (a: P, b: P, t: number): P => ({ x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) });

/** Where ab and cd cross, as shares of each, or null. */
function crossing(a: P, b: P, c: P, d: P): [number, number] | null {
  const [c1, c2, c3, c4] = [cross(a, b, c), cross(a, b, d), cross(c, d, a), cross(c, d, b)];
  if (c1 === c2 || c3 === c4 || c1 * c2 > 0 || c3 * c4 > 0) return null;
  return [c3 / (c3 - c4), c1 / (c1 - c2)];
}

export function addTraced({ nodes, edges: allEdges, paths, gone = [], doors = [], seams = [] }: TracedInput): TracedResult {
  if (nodes.length === 0) return { nodes, edges: allEdges, entranceOf: new Map(), added: 0, known: [] };
  const origin = nodes[0].coordinate;
  const [metersX, metersY] = [metersPerDegreeLongitude(origin.lat), metersPerDegreeLatitude()];
  const flat = (c: Coordinate): P => ({ x: (c.lng - origin.lng) * metersX, y: (c.lat - origin.lat) * metersY });
  const globe = (p: P): Coordinate => ({
    lat: Math.round((origin.lat + p.y / metersY) * 1e6) / 1e6,
    lng: Math.round((origin.lng + p.x / metersX) * 1e6) / 1e6,
  });

  const passes = (path: P[], p: P) => path.some((b, i) => i > 0 && closestPointOnSegment(p, path[i - 1], b).distance <= SAME_PATH_METERS);
  const goneAt = gone.map((points) => points.map(flat));
  const edges = allEdges.filter((edge) => {
    const path = edge.path.map(flat);
    return !goneAt.some((points) => points.every((p) => passes(path, p)));
  });

  const outNodes = [...nodes];
  const spots = nodes.map((node) => flat(node.coordinate));
  const numberOf = new Map(nodes.map((node, i) => [node.id, i]));
  const addNode = (id: string, p: P) => {
    outNodes.push({ id, coordinate: globe(p) });
    return spots.push(p) - 1;
  };
  const lineOf = (id: string, points: P[], meters?: number): Line => {
    const at = [0];
    points.slice(1).forEach((p, i) => at.push(at[i] + distance(points[i], p)));
    const length = at[at.length - 1];
    return { id, points, at, length, stretch: meters !== undefined && length > 0 ? meters / length : 1, stops: [] };
  };
  const lines: Line[] = edges.map((edge) => {
    const line = lineOf(edge.id, edge.path.map(flat), edge.distanceMeters);
    line.path = edge.path;
    line.stops.push({ at: 0, node: numberOf.get(edge.fromNodeId)! }, { at: line.length, node: numberOf.get(edge.toNodeId)! });
    return line;
  });

  let made = 0;
  /** The node `at` meters along a line: one already within reach, or a new one there. */
  const stopOn = (line: Line, at: number, p: P, node?: number): number => {
    const near = line.stops.reduce<{ at: number; node: number } | null>(
      (best, stop) => (Math.abs(stop.at - at) < TOUCH_METERS && (!best || Math.abs(stop.at - at) < Math.abs(best.at - at)) ? stop : best),
      null
    );
    if (near) return near.node;
    const number = node ?? addNode(`t${made++}`, p);
    line.stops.push({ at, node: number });
    return number;
  };
  /** The nearest spot on any of `among`, or null past `reach`. */
  const nearest = (p: P, among: Line[], reach: number) => {
    let best: { line: Line; at: number; spot: P; meters: number } | null = null;
    for (const line of among) {
      for (let i = 1; i < line.points.length; i++) {
        const { t, distance: meters } = closestPointOnSegment(p, line.points[i - 1], line.points[i]);
        if (meters > reach || (best && meters >= best.meters)) continue;
        best = { line, at: line.at[i - 1] + t * (line.at[i] - line.at[i - 1]), spot: along(line.points[i - 1], line.points[i], t), meters };
      }
    }
    return best;
  };
  const near = (points: P[], margin: number) => {
    const [xs, ys] = [points.map((p) => p.x), points.map((p) => p.y)];
    const [x0, x1, y0, y1] = [Math.min(...xs) - margin, Math.max(...xs) + margin, Math.min(...ys) - margin, Math.max(...ys) + margin];
    return lines.filter(
      ({ points: other }) =>
        other.some((p, i) => {
          const q = other[i + 1] ?? p;
          return Math.min(p.x, q.x) <= x1 && Math.max(p.x, q.x) >= x0 && Math.min(p.y, q.y) <= y1 && Math.max(p.y, q.y) >= y0;
        })
    );
  };

  // ---- paths ----
  const known: number[] = [];
  const mapped = [...lines];
  paths.forEach((path, i) => {
    const line = lineOf(`traced${i}`, path.map(flat));
    if (line.length < 1) return;
    const around = near(line.points, SAME_PATH_METERS);
    const steps = Math.max(2, Math.round(line.length / 2));
    let same = 0;
    for (let step = 0; step <= steps; step++) {
      const at = (step / steps) * line.length;
      const k = Math.max(1, line.at.findIndex((meters) => meters >= at));
      const p = along(line.points[k - 1], line.points[k], (at - line.at[k - 1]) / (line.at[k] - line.at[k - 1] || 1));
      if (nearest(p, around.filter((other) => mapped.includes(other)), SAME_PATH_METERS)) same++;
    }
    if (same / (steps + 1) >= SAME_PATH_SHARE) {
      known.push(i);
      return;
    }
    // Its ends, on a path they touch.
    for (const at of [0, line.length]) {
      const p = line.points[at === 0 ? 0 : line.points.length - 1];
      const touched = nearest(p, around, TOUCH_METERS);
      line.stops.push({ at, node: touched ? stopOn(touched.line, touched.at, touched.spot) : addNode(`t${made++}`, p) });
    }
    // Where it crosses one.
    for (const other of around) {
      for (let a = 1; a < line.points.length; a++) {
        for (let b = 1; b < other.points.length; b++) {
          const met = crossing(line.points[a - 1], line.points[a], other.points[b - 1], other.points[b]);
          if (!met) continue;
          const p = along(line.points[a - 1], line.points[a], met[0]);
          stopOn(line, line.at[a - 1] + met[0] * (line.at[a] - line.at[a - 1]), p, stopOn(other, other.at[b - 1] + met[1] * (other.at[b] - other.at[b - 1]), p));
        }
      }
    }
    lines.push(line);
  });

  // ---- doors ----
  const entranceOf = new Map<string, string>();
  const walks = [...lines];
  doors.forEach(({ poiId, at }, i) => {
    const p = flat(at);
    const found = nearest(p, walks, DOOR_REACH_METERS);
    if (!found) return;
    const to = stopOn(found.line, found.at, found.spot);
    const door = addNode(`door${i}`, p);
    entranceOf.set(outNodes[door].id, poiId);
    const line = lineOf(`toDoor${i}`, [p, spots[to]]);
    line.stops.push({ at: 0, node: door }, { at: line.length, node: to });
    lines.push(line);
  });

  // ---- seams ----
  for (const seam of seams) {
    const ring = seam.map(flat);
    ring.forEach((c, i) => {
      const d = ring[(i + 1) % ring.length];
      for (const line of near([c, d], 0)) {
        for (let k = 1; k < line.points.length; k++) {
          const met = crossing(line.points[k - 1], line.points[k], c, d);
          if (met) stopOn(line, line.at[k - 1] + met[0] * (line.at[k] - line.at[k - 1]), along(line.points[k - 1], line.points[k], met[0]));
        }
      }
    });
  }

  // ---- back to edges ----
  const outEdges = lines.flatMap((line, i): WalkwayEdge[] => {
    if (i < edges.length && line.stops.length === 2) return [edges[i]];
    const stops = [...line.stops].sort((a, b) => a.at - b.at);
    return stops.slice(1).flatMap((to, k) => {
      const from = stops[k];
      if (from.node === to.node) return [];
      const between = line.points.flatMap((p, n) => (line.at[n] > from.at + 0.01 && line.at[n] < to.at - 0.01 ? [line.path?.[n] ?? globe(p)] : []));
      return [
        {
          id: k === 0 ? line.id : `${line.id}/${k}`,
          fromNodeId: outNodes[from.node].id,
          toNodeId: outNodes[to.node].id,
          distanceMeters: (to.at - from.at) * line.stretch,
          path: [outNodes[from.node].coordinate, ...between, outNodes[to.node].coordinate],
        },
      ];
    });
  });
  return { nodes: outNodes, edges: outEdges, entranceOf, added: paths.length - known.length, known };
}
