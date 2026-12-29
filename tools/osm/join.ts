import { metersPerDegreeLatitude, metersPerDegreeLongitude } from '../../src/routing/geo.ts';
import type { Coordinate } from '../../src/types/map.ts';
import { closestPointOnSegment, type PlanarPoint, type WalkwayEdge, type WalkwayNode } from './transform.ts';

/**
 * Fills in what OpenStreetMap leaves out of a walking map. OSM draws paths as lines, and its lines often stop
 * just short of each other: a parking lot's lanes rarely touch the sidewalk around it, so a route went all the
 * way round a lot anyone would walk across. Four passes, in this order:
 *
 *   gaps   a path that ends within a few steps of another is joined to it, and where a lane or path comes out on a
 *          quiet street, the sidewalk across the street is too: nobody walks to the corner to cross one;
 *   lots   an open parking lot can be crossed, from any path along its edge to any other;
 *   doors  a door joins the nearest path it can be reached from, not one behind the building;
 *   sides  a building nobody has mapped the doors of is reached from any path beside it.
 *
 * No link goes through a building, over a named street, or over a barrier someone traced
 * (src/data/path-barriers.ts). Pure, like transform.ts: import.mts runs it on every import, and
 * `npm run join:paths` runs it on the data already in src/data/.
 */

/** Two paths this close, with nothing between them, are taken to meet. About 15 steps. */
export const GAP_METERS = 12;
/** A sidewalk this close to a lot's edge is beside it. */
export const LOT_EDGE_METERS = 12;
/** How often along a lot's edge a walk may step into it. */
const LOT_STEP_METERS = 30;
/** A crossing is added only where the way that is already there is this many times longer. */
const LOT_DETOUR = 1.2;
/** How far a door may be from the path it joins. */
const DOOR_REACH_METERS = 30;
/** A path this close to a building is beside it, and one spot is enough for each stretch this long. */
const BESIDE_METERS = 25;
/** A meter of wall counts as this many: a door leads outside, not through its own building. */
const WALL_COST = 6;

/** `area`: across an open lot rather than along a path (graph.ts makes it cost a little more). */
export type JoinEdge = WalkwayEdge & { area?: true };
export type JoinInput = {
  nodes: WalkwayNode[];
  edges: WalkwayEdge[];
  /** Nodes that are building doors. */
  doorIds: ReadonlySet<string>;
  /** Buildings with no doors on the map. */
  doorless?: { id: string; outlines: Coordinate[][] }[];
  /** Outlines nobody walks through: buildings and parking garages. */
  solids: Coordinate[][];
  /** Outlines of open parking lots. */
  lots: Coordinate[][];
  /** Streets people cross anywhere. */
  quiet?: Coordinate[][];
  /** Lines no link may cross: named streets, and the traced fences and water. */
  barriers: Coordinate[][];
};
export type JoinResult = {
  nodes: WalkwayNode[];
  edges: JoinEdge[];
  /** Node id -> the doorless buildings it is beside. */
  beside: Map<string, string[]>;
  gaps: number;
  crossings: number;
  doors: number;
};

type P = PlanarPoint;
type Box = { x0: number; y0: number; x1: number; y1: number };
/** A line's piece, `at` meters along its edge. */
type Piece = { edge: number; a: P; b: P; at: number; length: number };

const distance = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y);
const boxOf = (points: P[], margin = 0): Box => ({
  x0: Math.min(...points.map((p) => p.x)) - margin,
  y0: Math.min(...points.map((p) => p.y)) - margin,
  x1: Math.max(...points.map((p) => p.x)) + margin,
  y1: Math.max(...points.map((p) => p.y)) + margin,
});

/** Things looked up by where they are, in 40 m squares. */
class Grid<T> {
  private cells = new Map<string, { item: T; box: Box }[]>();
  private each(box: Box, visit: (key: string) => void) {
    for (let x = Math.floor(box.x0 / 40); x <= Math.floor(box.x1 / 40); x++) {
      for (let y = Math.floor(box.y0 / 40); y <= Math.floor(box.y1 / 40); y++) visit(`${x},${y}`);
    }
  }
  add(item: T, box: Box) {
    this.each(box, (key) => {
      const cell = this.cells.get(key);
      if (cell) cell.push({ item, box });
      else this.cells.set(key, [{ item, box }]);
    });
  }
  near(box: Box): T[] {
    const found = new Set<T>();
    this.each(box, (key) => {
      for (const { item, box: b } of this.cells.get(key) ?? []) {
        if (b.x0 <= box.x1 && b.x1 >= box.x0 && b.y0 <= box.y1 && b.y1 >= box.y0) found.add(item);
      }
    });
    return [...found];
  }
}

const cross = (o: P, a: P, b: P) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
/** How far along ab it meets cd (0 to 1), or null. Touching counts. */
function meetsAt(a: P, b: P, c: P, d: P): number | null {
  const [c1, c2, c3, c4] = [cross(a, b, c), cross(a, b, d), cross(c, d, a), cross(c, d, b)];
  if (c1 * c2 > 0 || c3 * c4 > 0 || c3 === c4) return null;
  return c3 / (c3 - c4);
}
function inRing(p: P, ring: P[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = [ring[i], ring[j]];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}
/** The stretches of a-b inside a ring, in meters. */
function insideMeters(a: P, b: P, ring: P[]): number {
  const cuts = [0, 1];
  ring.forEach((c, i) => {
    const t = meetsAt(a, b, c, ring[(i + 1) % ring.length]);
    if (t !== null) cuts.push(t);
  });
  cuts.sort((x, y) => x - y);
  const on = (t: number) => ({ x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) });
  let share = 0;
  for (let i = 1; i < cuts.length; i++) if (cuts[i] > cuts[i - 1] && inRing(on((cuts[i] + cuts[i - 1]) / 2), ring)) share += cuts[i] - cuts[i - 1];
  return share * distance(a, b);
}
function toRing(p: P, ring: P[]): number {
  if (inRing(p, ring)) return 0;
  let best = Infinity;
  ring.forEach((a, i) => (best = Math.min(best, closestPointOnSegment(p, a, ring[(i + 1) % ring.length]).distance)));
  return best;
}

export function joinPaths({ nodes, edges, doorIds, doorless = [], solids, lots, quiet = [], barriers }: JoinInput): JoinResult {
  if (nodes.length === 0) return { nodes, edges, beside: new Map(), gaps: 0, crossings: 0, doors: 0 };
  const origin = nodes[0].coordinate;
  const [metersX, metersY] = [metersPerDegreeLongitude(origin.lat), metersPerDegreeLatitude()];
  const flat = (c: Coordinate): P => ({ x: (c.lng - origin.lng) * metersX, y: (c.lat - origin.lat) * metersY });
  const globe = (p: P): Coordinate => ({
    lat: Math.round((origin.lat + p.y / metersY) * 1e6) / 1e6,
    lng: Math.round((origin.lng + p.x / metersX) * 1e6) / 1e6,
  });

  const solidGrid = new Grid<P[]>();
  for (const outline of solids) {
    const ring = outline.map(flat);
    if (ring.length >= 3) solidGrid.add(ring, boxOf(ring));
  }
  const barrierGrid = new Grid<[P, P]>();
  for (const line of barriers) {
    const points = line.map(flat);
    for (let i = 1; i < points.length; i++) barrierGrid.add([points[i - 1], points[i]], boxOf([points[i - 1], points[i]]));
  }
  /** Meters of building a straight walk would go through. */
  const wall = (a: P, b: P) => solidGrid.near(boxOf([a, b])).reduce((sum, ring) => sum + insideMeters(a, b, ring), 0);
  /** A barrier in the way. Ending on one is fine: a driveway ends on its street. */
  const barred = (a: P, b: P) =>
    barrierGrid.near(boxOf([a, b])).some(([c, d]) => {
      const t = meetsAt(a, b, c, d);
      const length = distance(a, b);
      return t !== null && t * length > 0.5 && (1 - t) * length > 0.5;
    });
  // Half a meter of wall is a corner clipped by an outline that is a little off.
  const clear = (a: P, b: P) => wall(a, b) < 0.5 && !barred(a, b);

  // ---- the graph being added to: points (nodes, and new ones partway along edges) and what joins them ----
  const points: P[] = nodes.map((node) => flat(node.coordinate));
  const numberOf = new Map(nodes.map((node, i) => [node.id, i]));
  const lines = edges.map((edge) => edge.path.map(flat));
  const lengths = lines.map((line) => line.slice(1).reduce((sum, p, i) => sum + distance(line[i], p), 0));
  const splits = edges.map(() => [] as { at: number; point: number }[]);
  const links: { from: number; to: number; meters: number; area?: true }[] = [];
  const removed = new Set<number>();
  const pieces = new Grid<Piece>();
  lines.forEach((line, edge) => {
    let at = 0;
    for (let i = 1; i < line.length; i++) {
      const length = distance(line[i - 1], line[i]);
      if (length === 0) continue;
      pieces.add({ edge, a: line[i - 1], b: line[i], at, length }, boxOf([line[i - 1], line[i]]));
      at += length;
    }
  });
  const ends = edges.map((edge) => [numberOf.get(edge.fromNodeId)!, numberOf.get(edge.toNodeId)!] as const);
  // Real length over drawn length: a thinned shape is a little shorter than the walk it stands for.
  const stretch = edges.map((edge, i) => (lengths[i] > 0 ? edge.distanceMeters / lengths[i] : 1));

  const steps: Map<number, number>[] = points.map(() => new Map());
  const connect = (a: number, b: number, meters: number) => {
    if (meters < (steps[a].get(b) ?? Infinity)) {
      steps[a].set(b, meters);
      steps[b].set(a, meters);
    }
  };
  ends.forEach(([a, b], i) => connect(a, b, edges[i].distanceMeters));

  /** The point `at` meters along an edge: one of its ends, one already made there, or a new one. */
  const pointOn = (edge: number, at: number, p: P): number => {
    const [from, to] = ends[edge];
    if (at < 1.5) return from;
    if (at > lengths[edge] - 1.5) return to;
    const known = splits[edge].find((split) => Math.abs(split.at - at) < 1.5);
    if (known) return known.point;
    const point = points.push(p) - 1;
    steps.push(new Map());
    const stops = [{ at: 0, point: from }, ...splits[edge], { at: lengths[edge], point: to }];
    const after = stops.findIndex((stop) => stop.at > at);
    connect(stops[after - 1].point, point, (at - stops[after - 1].at) * stretch[edge]);
    connect(point, stops[after].point, (stops[after].at - at) * stretch[edge]);
    splits[edge].push({ at, point });
    splits[edge].sort((x, y) => x.at - y.at);
    return point;
  };
  /** The shortest way there is now, or Infinity past `limit`. */
  const walk = (from: number, to: number, limit: number): number => {
    const best = new Map([[from, 0]]);
    const open: [number, number][] = [[0, from]];
    while (open.length) {
      let least = 0;
      for (let i = 1; i < open.length; i++) if (open[i][0] < open[least][0]) least = i;
      const [meters, at] = open[least];
      open[least] = open[open.length - 1];
      open.pop();
      if (at === to) return meters;
      if (meters > best.get(at)!) continue;
      for (const [next, length] of steps[at]) {
        const total = meters + length;
        if (total > limit || total >= (best.get(next) ?? Infinity)) continue;
        best.set(next, total);
        open.push([total, next]);
      }
    }
    return Infinity;
  };
  const link = (a: number, b: number, area?: true) => {
    const meters = distance(points[a], points[b]);
    links.push({ from: a, to: b, meters, ...(area && { area }) });
    connect(a, b, meters);
  };
  /** The spots on nearby paths a straight walk from `p` reaches, nearest first. */
  const spots = (p: P, reach: number) =>
    pieces
      .near(boxOf([p], reach))
      .map((piece) => {
        const { t, distance: meters } = closestPointOnSegment(p, piece.a, piece.b);
        const spot = { x: piece.a.x + t * (piece.b.x - piece.a.x), y: piece.a.y + t * (piece.b.y - piece.a.y) };
        return { edge: piece.edge, at: piece.at + t * piece.length, spot, meters };
      })
      .filter(({ meters }) => meters <= reach)
      .sort((x, y) => x.meters - y.meters);

  // ---- gaps ----
  const degree = nodes.map(() => 0);
  for (const [a, b] of ends) {
    degree[a]++;
    degree[b]++;
  }
  const quietGrid = new Grid<[P, P]>();
  for (const line of quiet) {
    const on = line.map(flat);
    for (let i = 1; i < on.length; i++) quietGrid.add([on[i - 1], on[i]], boxOf([on[i - 1], on[i]]));
  }
  const onQuiet = (p: P) => quietGrid.near(boxOf([p], 1)).some(([a, b]) => closestPointOnSegment(p, a, b).distance < 1);
  let gaps = 0;
  nodes.forEach((node, i) => {
    if (doorIds.has(node.id) || !(degree[i] === 1 || (degree[i] >= 3 && onQuiet(points[i])))) return;
    for (const { edge, at, spot, meters } of spots(points[i], GAP_METERS)) {
      if (ends[edge].includes(i) || !clear(points[i], spot)) continue;
      const to = pointOn(edge, at, spot);
      // Not where there is a short way round already: the path only bends back near itself, or an earlier link does.
      if (to !== i && walk(i, to, meters * 3 + 10) === Infinity) {
        link(i, to);
        gaps++;
      }
    }
  });

  // ---- lots ----
  let crossings = 0;
  for (const outline of lots) {
    const ring = outline.map(flat);
    if (ring.length < 3) continue;
    // Where a walk can step in or out: along every path in the lot or beside it.
    const around = new Set<number>();
    for (const piece of pieces.near(boxOf(ring, LOT_EDGE_METERS))) {
      if (doorIds.has(edges[piece.edge].fromNodeId) || doorIds.has(edges[piece.edge].toNodeId)) continue;
      const count = Math.max(1, Math.round(piece.length / LOT_STEP_METERS));
      for (let i = 0; i <= count; i++) {
        const t = i / count;
        const p = { x: piece.a.x + t * (piece.b.x - piece.a.x), y: piece.a.y + t * (piece.b.y - piece.a.y) };
        if (toRing(p, ring) > LOT_EDGE_METERS) continue;
        const near = [...around].find((other) => distance(points[other], p) < LOT_STEP_METERS / 3);
        if (near === undefined) around.add(pointOn(piece.edge, piece.at + t * piece.length, p));
      }
    }
    const stops = [...around];
    const pairs: [number, number, number][] = [];
    for (let i = 0; i < stops.length; i++) {
      for (let j = i + 1; j < stops.length; j++) {
        const [a, b] = [points[stops[i]], points[stops[j]]];
        const meters = distance(a, b);
        // Across the lot, not along the strip beside it.
        if (meters < 3 || insideMeters(a, b, ring) < Math.max(meters - LOT_EDGE_METERS * 2, meters * 0.4)) continue;
        pairs.push([meters, stops[i], stops[j]]);
      }
    }
    // Shortest first, and only where the walk that is there by then is no good: a few links do for the whole lot.
    for (const [meters, a, b] of pairs.sort((x, y) => x[0] - y[0])) {
      if (walk(a, b, meters * LOT_DETOUR) < Infinity || !clear(points[a], points[b])) continue;
      link(a, b, true);
      crossings++;
    }
  }

  // ---- doors ----
  let doors = 0;
  const own = new Map<number, number>();
  ends.forEach(([a, b], edge) => {
    if (doorIds.has(nodes[a].id) && degree[a] === 1) own.set(a, edge);
    if (doorIds.has(nodes[b].id) && degree[b] === 1) own.set(b, edge);
  });
  const price = (a: P, b: P) => distance(a, b) + wall(a, b) * WALL_COST;
  for (const [door, edge] of own) {
    const now = lines[edge].slice(1).reduce((sum, p, i) => sum + price(lines[edge][i], p), 0);
    let best: { edge: number; at: number; spot: P; price: number } | null = null;
    for (const found of spots(points[door], DOOR_REACH_METERS)) {
      if (found.edge === edge || own.get(ends[found.edge][0]) === found.edge || own.get(ends[found.edge][1]) === found.edge) continue;
      if (best && found.meters >= best.price) break;
      if (barred(points[door], found.spot)) continue;
      const cost = price(points[door], found.spot);
      if (!best || cost < best.price) best = { edge: found.edge, at: found.at, spot: found.spot, price: cost };
    }
    if (!best || best.price > now - 2) continue;
    const other = ends[edge][0] === door ? ends[edge][1] : ends[edge][0];
    link(door, pointOn(best.edge, best.at, best.spot));
    doors++;
    // The old link goes when it ran through a wall, unless something else hangs on it.
    if (degree[other] >= 3 && !splits[edge].length && now - distance(points[door], points[other]) > WALL_COST * 3) removed.add(edge);
  }

  // ---- sides ----
  const besidePoint = new Map<number, string[]>();
  for (const { id, outlines } of doorless) {
    for (const outline of outlines) {
      const ring = outline.map(flat);
      const found = pieces
        .near(boxOf(ring, BESIDE_METERS))
        .filter((piece) => !own.has(ends[piece.edge][0]) && !own.has(ends[piece.edge][1]) && !removed.has(piece.edge))
        .flatMap((piece) => {
          const count = Math.max(1, Math.ceil(piece.length / 10));
          return Array.from({ length: count + 1 }, (_, i) => {
            const t = i / count;
            const spot = { x: piece.a.x + t * (piece.b.x - piece.a.x), y: piece.a.y + t * (piece.b.y - piece.a.y) };
            return { edge: piece.edge, at: piece.at + t * piece.length, spot, meters: toRing(spot, ring) };
          });
        })
        .filter(({ meters }) => meters > 0 && meters <= BESIDE_METERS)
        .sort((x, y) => x.meters - y.meters);
      const taken: P[] = [];
      for (const { edge, at, spot } of found) {
        if (taken.some((other) => distance(other, spot) < BESIDE_METERS)) continue;
        // The walk from the path to the wall itself: nothing else in between.
        const wallAt = ring.reduce<{ p: P; meters: number }>(
          (best, a, i) => {
            const b = ring[(i + 1) % ring.length];
            const { t, distance: meters } = closestPointOnSegment(spot, a, b);
            return meters < best.meters ? { p: { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) }, meters } : best;
          },
          { p: ring[0], meters: Infinity }
        ).p;
        if (!clear(spot, wallAt)) continue;
        taken.push(spot);
        const point = pointOn(edge, at, spot);
        const known = besidePoint.get(point);
        if (!known) besidePoint.set(point, [id]);
        else if (!known.includes(id)) known.push(id);
      }
    }
  }

  // ---- back to nodes and edges ----
  const idOf = (point: number) => (point < nodes.length ? nodes[point].id : `j${point - nodes.length}`);
  const out: JoinEdge[] = [];
  const used = new Set<number>();
  // Lanes inside an open lot are open ground too: a route across it is drawn straight (route.ts).
  const openRings = lots.map((outline) => outline.map(flat)).map((ring) => ({ ring, box: boxOf(ring) }));
  const inLot = (p: P) =>
    openRings.some(({ ring, box }) => p.x >= box.x0 && p.x <= box.x1 && p.y >= box.y0 && p.y <= box.y1 && inRing(p, ring));
  const add = (edge: JoinEdge, a: number, b: number) => {
    if (a === b) return;
    out.push(edge.path.every((c) => inLot(flat(c))) ? { ...edge, area: true } : edge);
    used.add(a).add(b);
  };
  edges.forEach((edge, i) => {
    if (removed.has(i)) return;
    if (!splits[i].length) return add(edge, ...ends[i]);
    const stops = [{ at: 0, point: ends[i][0] }, ...splits[i], { at: lengths[i], point: ends[i][1] }];
    for (let k = 1; k < stops.length; k++) {
      const [from, to] = [stops[k - 1], stops[k]];
      const path: Coordinate[] = [];
      let at = 0;
      lines[i].forEach((p, n) => {
        if (n > 0) at += distance(lines[i][n - 1], p);
        if (at > from.at + 0.01 && at < to.at - 0.01) path.push(edge.path[n]);
      });
      const place = (point: number) => (point < nodes.length ? nodes[point].coordinate : globe(points[point]));
      add(
        {
          id: k === 1 ? edge.id : `${edge.id}-${k}`,
          fromNodeId: idOf(from.point),
          toNodeId: idOf(to.point),
          distanceMeters: (to.at - from.at) * stretch[i],
          path: [place(from.point), ...path, place(to.point)],
        },
        from.point,
        to.point
      );
    }
  });
  const place = (point: number) => (point < nodes.length ? nodes[point].coordinate : globe(points[point]));
  links.forEach(({ from, to, meters, area }, i) =>
    add(
      {
        id: `j-e${i}`,
        fromNodeId: idOf(from),
        toNodeId: idOf(to),
        distanceMeters: meters,
        ...(area && { area }),
        path: [place(from), place(to)],
      },
      from,
      to
    )
  );
  const outNodes = [...nodes, ...points.slice(nodes.length).map((p, i) => ({ id: `j${i}`, coordinate: globe(p) }))].filter((_, i) => used.has(i));
  const beside = new Map([...besidePoint].filter(([point]) => used.has(point)).map(([point, ids]) => [idOf(point), ids] as const));
  return { nodes: outNodes, edges: out, beside, gaps, crossings, doors };
}
