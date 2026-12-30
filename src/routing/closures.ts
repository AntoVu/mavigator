import { CLOSURES, type Closure } from '@/data/closures';
import { distanceMeters } from '@/routing/geo';
import type { Coordinate, MapEdge, MapNode } from '@/types/map';

/** Closed areas (src/data/closures.ts), taken out of the walkable graph as it is built. */

export function isInside({ lat, lng }: Coordinate, area: Coordinate[]): boolean {
  let inside = false;
  for (let i = 0, j = area.length - 1; i < area.length; j = i++) {
    const [a, b] = [area[i], area[j]];
    if (a.lat > lat !== b.lat > lat && lng < ((b.lng - a.lng) * (lat - a.lat)) / (b.lat - a.lat) + a.lng) inside = !inside;
  }
  return inside;
}

/** How closely a path is looked at. Paths are cut at the fence (tools/osm/traced.ts), so a coarse look is enough. */
const STEP_METERS = 3;

type Bounds = [south: number, north: number, west: number, east: number];
function boundsOf(area: Coordinate[]): Bounds {
  const lats = area.map((p) => p.lat);
  const lngs = area.map((p) => p.lng);
  return [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
}

/** Whether any of a path is inside. Its two ends don't count: they may stand at the fence. */
function goesInside(path: Coordinate[], area: Coordinate[], [south, north, west, east]: Bounds): boolean {
  if (path.every((p) => p.lat < south) || path.every((p) => p.lat > north) || path.every((p) => p.lng < west) || path.every((p) => p.lng > east)) return false;
  return path.slice(1).some((b, i) => {
    const a = path[i];
    const steps = Math.max(2, Math.ceil(distanceMeters(a, b) / STEP_METERS));
    return Array.from({ length: steps - 1 }, (_, k) => (k + 1) / steps).some((t) =>
      isInside({ lat: a.lat + t * (b.lat - a.lat), lng: a.lng + t * (b.lng - a.lng) }, area)
    );
  });
}

const CLOSED_AREAS = CLOSURES.map(({ area }) => ({ area, bounds: boundsOf(area) }));
/** Whether a line goes through anywhere closed. */
export const isShut = (path: Coordinate[]) => CLOSED_AREAS.some(({ area, bounds }) => goesInside(path, area, bounds));

/** The paths that are open: what is left of them in one piece, since nobody can reach a scrap behind a fence. */
export function openPaths(nodes: MapNode[], edges: MapEdge[], closures: Closure[] = CLOSURES): MapEdge[] {
  if (closures.length === 0) return edges;
  const at = new Map(nodes.map((node) => [node.id, node.coordinate]));
  const areas = closures.map(({ area }) => ({ area, bounds: boundsOf(area) }));
  const shut = closedDoors(nodes, closures);
  const open = edges.filter((edge) => {
    if (shut.has(edge.fromNodeId) || shut.has(edge.toNodeId)) return false;
    const [from, to] = [at.get(edge.fromNodeId), at.get(edge.toNodeId)];
    if (!from || !to) return true;
    const path = edge.path ?? [from, to];
    return !areas.some(({ area, bounds }) => goesInside(path, area, bounds));
  });
  return open.length === edges.length ? edges : largestPiece(open);
}

function largestPiece(edges: MapEdge[]): MapEdge[] {
  const parent = new Map<string, string>();
  const rootOf = (id: string): string => {
    let root = id;
    for (let up = parent.get(root); up !== undefined && up !== root; up = parent.get(root)) root = up;
    parent.set(id, root);
    return root;
  };
  for (const edge of edges) parent.set(rootOf(edge.fromNodeId), rootOf(edge.toNodeId));
  const sizes = new Map<string, number>();
  let most = '';
  for (const edge of edges) {
    const root = rootOf(edge.fromNodeId);
    const size = (sizes.get(root) ?? 0) + 1;
    sizes.set(root, size);
    if (size > (sizes.get(most) ?? 0)) most = root;
  }
  return edges.filter((edge) => rootOf(edge.fromNodeId) === most);
}

/** The doors into a closed part of a building. */
function closedDoors(nodes: MapNode[], closures: Closure[]): Set<string> {
  const parts = closures.flatMap(({ inside }) => inside ?? []);
  return new Set(
    nodes.filter((node) => parts.some(({ poiId, area }) => node.entranceOf === poiId && isInside(node.coordinate, area))).map((node) => node.id)
  );
}

/** A building's hallways, without any part of it that is closed. */
export function openHallways(poiId: string, nodes: MapNode[], edges: MapEdge[], closures: Closure[] = CLOSURES): MapEdge[] {
  const areas = closures.flatMap(({ inside }) => (inside?.poiId === poiId ? [inside.area] : []));
  if (areas.length === 0) return edges;
  const closed = new Set(nodes.filter((node) => areas.some((area) => isInside(node.coordinate, area))).map((node) => node.id));
  return edges.filter((edge) => !closed.has(edge.fromNodeId) && !closed.has(edge.toNodeId));
}

/** What is closed at a building: the part of it, and whether a spot in it is in that part. */
export function closedPartOf(poiId: string, closures: Closure[] = CLOSURES): { closure: Closure; has: (at: Coordinate) => boolean } | undefined {
  const closure = closures.find(({ inside }) => inside?.poiId === poiId);
  return closure && { closure, has: (at) => isInside(at, closure.inside!.area) };
}
