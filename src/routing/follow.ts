import { metersPerDegreeLatitude, metersPerDegreeLongitude } from '@/routing/geo';
import type { RoutePlan } from '@/routing/route';
import type { RouteLeg } from '@/routing/legs';
import type { Coordinate } from '@/types/map';

/**
 * Following a planned walk, the way a navigation app does: the route is planned once, and as the user
 * moves only their place along it changes. It is planned again when they leave it.
 *
 * Planning from scratch at every GPS fix instead made the directions reshuffle with each one: a few
 * meters of noise changes the first turn, or which path is nearest. While the user is on the route,
 * what is left of it is still the best way (any part of a shortest path is itself a shortest path), so
 * nothing is lost by keeping it.
 */

/** Off the line by less than this is GPS noise or the other side of the walkway, not a wrong turn. */
export const ON_ROUTE_METERS = 20;
/** However vague the GPS, this far off is off the route. */
const MAX_ON_ROUTE_METERS = 45;
/** Where a route passes near itself, being this much further along it has to be worth a meter closer. */
const PROGRESS_PER_METER = 20;

export type Progress = {
  /** Meters walked along the line. */
  alongMeters: number;
  /** Meters from the line. */
  offMeters: number;
};

/**
 * Where `position` is along `path`: the nearest point on it, preferring one near `expected` meters
 * along when the line passes close to itself.
 */
export function progressAlong(path: Coordinate[], position: Coordinate, expected?: number): Progress {
  const metersLat = metersPerDegreeLatitude();
  const metersLng = metersPerDegreeLongitude(position.lat);
  const x = (c: Coordinate) => (c.lng - position.lng) * metersLng;
  const y = (c: Coordinate) => (c.lat - position.lat) * metersLat;
  let best: Progress = { alongMeters: 0, offMeters: path.length ? Math.hypot(x(path[0]), y(path[0])) : Infinity };
  let bestScore = Infinity;
  let along = 0;
  for (let i = 0; i + 1 < path.length; i++) {
    const ax = x(path[i]);
    const ay = y(path[i]);
    const dx = x(path[i + 1]) - ax;
    const dy = y(path[i + 1]) - ay;
    const length = Math.hypot(dx, dy);
    const t = length === 0 ? 0 : Math.min(1, Math.max(0, -(ax * dx + ay * dy) / (length * length)));
    const offMeters = Math.hypot(ax + t * dx, ay + t * dy);
    const alongMeters = along + t * length;
    const score = offMeters + (expected === undefined ? 0 : Math.abs(alongMeters - expected) / PROGRESS_PER_METER);
    if (score < bestScore) {
      bestScore = score;
      best = { alongMeters, offMeters };
    }
    along += length;
  }
  return best;
}

/** What a screen plans once: the route, and whatever was decided with it (which vending machine is nearest). */
type Planned = { route: RoutePlan | null };
type Walk<T extends Planned> = { inputs: readonly unknown[]; plan: T; position: Coordinate; alongMeters: number };
/** The walk in progress to each destination, shared by the screens showing it (outdoors and inside). */
const walks = new Map<string, Walk<Planned>>();

/**
 * The walk in progress from `position` to `key`, and how far along its route that is. `makePlan` is only
 * called for a new destination, when an input to it changed, or when the user has left the route.
 */
export function followWalk<T extends Planned>({
  key,
  inputs,
  position,
  accuracy,
  hasArrived,
  makePlan,
}: {
  key: string;
  inputs: readonly unknown[];
  position: Coordinate;
  /** The GPS's own idea of its error, in meters. */
  accuracy?: number;
  /** Whether that is inside the plan's destination, where GPS wanders through walls: never a reason to plan again. */
  hasArrived?: (plan: T) => boolean;
  makePlan: (from: Coordinate) => T;
}): { plan: T; alongMeters: number } {
  const walk = walks.get(key) as Walk<T> | undefined;
  if (walk && sameInputs(walk.inputs, inputs)) {
    if (walk.position === position) return walk;
    if (walk.plan.route) {
      const near = Math.min(Math.max(ON_ROUTE_METERS, accuracy ?? 0), MAX_ON_ROUTE_METERS);
      const progress = progressAlong(walk.plan.route.path, position, walk.alongMeters);
      if (hasArrived?.(walk.plan) || progress.offMeters <= near) return remember({ ...walk, position, alongMeters: progress.alongMeters });
    }
  }
  return remember({ inputs, plan: makePlan(position), position, alongMeters: 0 });

  function remember(next: Walk<T>) {
    walks.set(key, next);
    return next;
  }
}

const sameInputs = (a: readonly unknown[], b: readonly unknown[]) =>
  a.length === b.length && a.every((value, i) => Object.is(value, b[i]));

/** Forgets every walk in progress (tests). */
export function forgetWalks() {
  walks.clear();
}

/** What is left of a leg from `alongMeters` on. */
export function remainingLeg(leg: RouteLeg, alongMeters: number): RouteLeg {
  if (alongMeters <= 0) return leg;
  const metersLat = metersPerDegreeLatitude();
  const metersLng = metersPerDegreeLongitude(leg.path[0].lat);
  let left = alongMeters;
  for (let i = 0; i + 1 < leg.path.length; i++) {
    const a = leg.path[i];
    const b = leg.path[i + 1];
    const length = Math.hypot((b.lng - a.lng) * metersLng, (b.lat - a.lat) * metersLat);
    if (left < length) {
      const t = left / length;
      const at = { lat: a.lat + t * (b.lat - a.lat), lng: a.lng + t * (b.lng - a.lng) };
      return {
        path: [at, ...leg.path.slice(i + 1)],
        pathNodes: [undefined, ...leg.pathNodes.slice(i + 1)],
        meters: Math.max(0, leg.meters - alongMeters),
      };
    }
    left -= length;
  }
  const last = leg.path.length - 1;
  return { path: [leg.path[last], leg.path[last]], pathNodes: [undefined, leg.pathNodes[last]], meters: 0 };
}
