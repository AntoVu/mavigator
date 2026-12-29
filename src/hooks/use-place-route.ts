import { CROWD_ZONES } from '@/constants/foot-traffic';
import { useSchedule } from '@/context/schedule-context';
import { findBuilding } from '@/data/buildings';
import { CAMPUS_LOTS } from '@/data/campus-lots';
import { CAMPUS_POIS } from '@/data/campus-pois';
import { closestBuildingsWith, nearestAmenity, type AmenityId } from '@/routing/amenities';
import { getCampusGraph, useCampusGraph } from '@/routing/campus-graph';
import { activeCrowdZones, crowdCost, crowdedEdgeIds, crowdFactor, zonesOnRoute } from '@/routing/foot-traffic';
import { closedPartOf } from '@/routing/closures';
import { remainingDirections, routeDirections } from '@/routing/directions';
import { followWalk, remainingLeg } from '@/routing/follow';
import { insideRing } from '@/routing/geo';
import { entranceSide, splitRoute, type RouteLegs } from '@/routing/legs';
import { findRoomNode } from '@/routing/rooms';
import { findRoute } from '@/routing/route';
import { resolveStartPoint, type StartPoint } from '@/routing/start-point';
import { useAvoidCrowds } from '@/state/avoid-crowds';
import { useStaffRoutes } from '@/state/staff-routes';
import { useStartPoint } from '@/state/start-point';
import { useUserLocation } from '@/state/user-location';
import type { Coordinate } from '@/types/map';

/** Where a route goes: a building, and a room in it when there is one; or the nearest of an amenity. */
export type RouteTarget = { buildingId: string; room?: string } | { amenity: AmenityId };

/**
 * The app's one way to work out a walk: from the start point (or `from`, e.g. a parking lot) to
 * the target room's door, or to the building when the room isn't traced, split where it walks into
 * the building (splitRoute). The Map, Schedule and Parking tabs all route through here, so every
 * screen shows the same walk. Screens should not call findRoute themselves.
 */
export function usePlaceRoute(target: RouteTarget | null | undefined, from?: StartPoint) {
  const storedStart = useStartPoint();
  const startPoint = from ?? storedStart;
  const userLocation = useUserLocation();
  const avoidCrowds = useAvoidCrowds();
  // Settings > App Customization > Staff-only doors: keycard doors count as open.
  const staff = useStaffRoutes();
  const { currentTime } = useSchedule();
  // The destination's inside (best entrance, the room's door) and a room start's building.
  const placeId = target && 'buildingId' in target ? target.buildingId : undefined;
  const roomNumber = target && 'room' in target ? target.room : undefined;
  const amenity = target && 'amenity' in target ? target.amenity : undefined;
  // Resolved before the graph hook, to know which buildings to load for "nearest"; the hook
  // re-renders as buildings load, so getCampusGraph() is current here.
  const start = startPoint
    ? resolveStartPoint(startPoint, {
        pois: CAMPUS_POIS,
        lots: CAMPUS_LOTS,
        userLocation: userLocation?.coordinate ?? null,
        findRoom: (poiId, roomNumber) => findRoomNode(getCampusGraph(), poiId, roomNumber),
      })
    : null;
  const { graph: campusGraph, ready, missing, building } = useCampusGraph(
    placeId,
    startPoint?.kind === 'room' ? startPoint.poiId : undefined,
    // The nearest amenity: the few closest buildings that have one.
    ...(amenity && start ? closestBuildingsWith(amenity, start.coordinate) : [])
  );
  // Leaving from a building starts at its nearest door.
  const fromPoiId = startPoint?.kind === 'building' ? startPoint.poiId : undefined;

  // Busy now (the app's clock, so the Developer clock moves it too); avoided only when switched on.
  const busy = activeCrowdZones(CROWD_ZONES, currentTime);
  const avoiding = avoidCrowds && busy.length > 0;
  const factor = crowdFactor(busy, currentTime);

  // Everything decided at once when a walk is planned: where it ends (the nearest amenity is found first,
  // one search to all of them, then routed to like a room's door), the way there, the direct way it would
  // have been without avoiding crowds, and whether only a staff door is stopping it.
  const plan = (from: Coordinate) => {
    const ends = { fromNodeId: start?.nodeId, fromPoiId, fromSidewalk: startPoint?.kind === 'currentLocation' };
    const nearest = amenity ? nearestAmenity(campusGraph, from, amenity, { ...ends, allowRestricted: staff }) : null;
    const destination = findBuilding(placeId ?? nearest?.poiId ?? '');
    const wanted = nearest ?? (placeId && roomNumber ? findRoomNode(campusGraph, placeId, roomNumber) : null);
    const edgeCost = avoiding ? crowdCost(crowdedEdgeIds(campusGraph, busy), factor) : undefined;
    const routeTo = (allowRestricted: boolean, cost?: typeof edgeCost, room = wanted) =>
      destination
        ? findRoute(campusGraph, from, room ? room.coordinate : destination.coordinate, {
            ...ends,
            toNodeId: room?.id,
            toPoiId: room ? undefined : destination.id,
            allowRestricted,
            edgeCost: cost,
          })
        : null;
    const toRoom = routeTo(staff, edgeCost);
    // A room in a part of the building that is closed: the walk goes to the part that isn't.
    const closure = !toRoom && wanted && destination ? closedPartOf(destination.id)?.closure : undefined;
    const room = closure ? null : wanted;
    const route = closure ? routeTo(staff, edgeCost, null) : toRoom;
    return {
      route,
      destination,
      room,
      closure,
      legs: route && destination ? splitRoute(route, campusGraph, destination.id) : null,
      direct: edgeCost ? routeTo(staff, undefined, room) : route,
      // No public way in, but a staff-only hallway reaches it. ponytail: a second search, only on failure.
      staffOnly: !staff && !route && !!room && !!routeTo(true),
    };
  };

  // Until the building's inside is in, a route would only reach its door: wait for it instead.
  // A walk from where the user is standing is followed rather than planned again at each GPS fix (follow.ts).
  const isLive = startPoint?.kind === 'currentLocation' && userLocation?.source === 'gps';
  const walk =
    !ready || !start
      ? null
      : isLive
        ? followWalk({
            key: `${placeId ?? amenity}|${roomNumber ?? ''}`,
            inputs: [campusGraph, staff, avoiding && busy.map((zone) => zone.id).join(), avoiding && factor],
            position: start.coordinate,
            accuracy: userLocation?.accuracy,
            hasArrived: (planned) =>
              !!planned.destination?.footprints.some((ring) => insideRing(ring, start.coordinate)),
            makePlan: plan,
          })
        : { plan: plan(start.coordinate), alongMeters: 0 };

  const planned = walk?.plan;
  const route = planned?.route ?? null;
  const direct = planned?.direct ?? null;
  // The place is known before the walk is; the nearest amenity's only once it has been planned.
  const destination = planned?.destination ?? findBuilding(placeId ?? '');
  const room = planned?.room ?? null;
  const staffOnly = planned?.staffOnly ?? false;
  /** Why the walk stops at the building when its room is mapped: that part of it is closed. */
  const closure = planned?.closure;

  // What is left of the walk: the outdoor line and distances shrink as it is walked, the indoor leg doesn't.
  const outdoorPlan = planned?.legs?.outdoor ?? null;
  const legs: RouteLegs | null = planned?.legs
    ? { ...planned.legs, outdoor: outdoorPlan && remainingLeg(outdoorPlan, walk!.alongMeters) }
    : null;
  const directions =
    outdoorPlan && destination
      ? remainingDirections(
          routeDirections(outdoorPlan.path, {
            pathNodes: outdoorPlan.pathNodes,
            destinationName: legs?.entrance
              ? `${destination.name} (${entranceSide(legs.entrance.coordinate, destination.coordinate)} entrance)`
              : destination.name,
            buildingName: (poiId) => findBuilding(poiId)?.name,
          }),
          outdoorPlan.path,
          walk!.alongMeters
        )
      : [];

  const walked = route ? [...(route.startEdgeId ? [route.startEdgeId] : []), ...route.edgeIds] : [];
  const crowds = {
    busy,
    /** Busy zones this route still walks through. */
    through: route ? zonesOnRoute(walked, busy, campusGraph) : [],
    /** Busy zones the direct walk crosses and this one goes around. */
    avoided:
      avoiding && route && direct
        ? zonesOnRoute(direct.edgeIds, busy, campusGraph).filter((zone) => !zonesOnRoute(walked, [zone], campusGraph).length)
        : [],
    extraMeters: route && direct ? route.totalDistanceMeters - direct.totalDistanceMeters : 0,
  };

  return { startPoint, start, destination, room, route, legs, directions, staffOnly, closure, crowds, loading: !ready, missing, graph: campusGraph, building };
}
