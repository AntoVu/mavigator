import { useEffect } from 'react';

import { INDOOR_BUILDINGS } from '@/data/campus-indoor';
import { WALKWAY_EDGES, WALKWAY_NODES } from '@/data/campus-walkways';
import { openHallways, openPaths } from '@/routing/closures';
import { buildGraph, extendGraph, type WalkGraph } from '@/routing/graph';
import { createStore, useStore } from '@/state/create-store';
import type { IndoorBuildingData } from '@/types/map';

/**
 * The campus graph: outdoor walkways from the start, plus the hallways of each building loaded so
 * far. Indoor data is one file per building (src/data/indoor/), fetched the first time a screen
 * needs it, so opening the app downloads only the outdoor map. Loading one adds it to the graph and
 * re-renders every screen reading it.
 *
 * Routes to a building's door need no indoor data: entrances are walkway nodes (`entranceOf`). A
 * consequence: an outdoor route only cuts through a building that happens to be loaded.
 *
 * Tests that want a small graph of their own call `buildGraph` directly instead of importing this.
 */
type IndoorState = {
  /** Null until a building is loaded: the outdoor graph alone, `outdoorGraph()`. */
  graph: WalkGraph | null;
  buildings: ReadonlyMap<string, IndoorBuildingData>;
  /** Buildings whose download failed every try: routes go to their door until it works. */
  failed: ReadonlySet<string>;
};

const indoorStore = createStore<IndoorState>({ graph: null, buildings: new Map(), failed: new Set() });
const pending = new Map<string, Promise<void>>();

/** Built the first time anything asks: showing the map doesn't need it. */
let outdoors: WalkGraph | undefined;
const outdoorGraph = () => (outdoors ??= buildGraph(WALKWAY_NODES, openPaths(WALKWAY_NODES, WALKWAY_EDGES)));

/** Waits before trying a failed download again: campus Wi-Fi drops for a moment more often than for good. */
const RETRY_MS = [400, 1500];
async function download(poiId: string, retry: boolean) {
  for (const wait of retry ? RETRY_MS : []) {
    try {
      return await INDOOR_BUILDINGS[poiId].load();
    } catch {
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
  }
  return INDOOR_BUILDINGS[poiId].load();
}

/** Whether a building has an indoor map, without loading it. */
export const hasIndoorData = (poiId: string | undefined): poiId is string => !!poiId && poiId in INDOOR_BUILDINGS;

function loadOne(poiId: string, retry: boolean): Promise<void> {
  let loading = pending.get(poiId);
  if (!loading) {
    loading = download(poiId, retry).then(({ default: data }) => {
      const { buildings, failed } = indoorStore.get();
      indoorStore.set({
        graph: extendGraph(getCampusGraph(), data.nodes, openHallways(poiId, data.nodes, data.edges)),
        buildings: new Map(buildings).set(poiId, data),
        failed: new Set([...failed].filter((id) => id !== poiId)),
      });
    });
    // Offline, or the site was updated since this page was opened: tried again the next time it's wanted.
    loading.catch(() => {
      pending.delete(poiId);
      const state = indoorStore.get();
      indoorStore.set({ ...state, failed: new Set(state.failed).add(poiId) });
    });
    pending.set(poiId, loading);
  }
  return loading;
}

/**
 * Loads a building's indoor map and those of the buildings its doors lead into. `retry` waits and tries
 * a failed download again; without it (a form checking a room before it saves) a failure is told at once.
 */
export function loadIndoor(poiId: string, { retry = false } = {}): Promise<void> {
  if (!hasIndoorData(poiId)) return Promise.resolve();
  return Promise.all([poiId, ...INDOOR_BUILDINGS[poiId].links].map((id) => loadOne(id, retry))).then(() => undefined);
}

export const getCampusGraph = () => indoorStore.get().graph ?? outdoorGraph();
/** A loaded building's nodes, edges and floor plans; undefined until loaded. */
export const indoorBuilding = (poiId: string) => indoorStore.get().buildings.get(poiId);

/** The graph as a store of its own, so reading it is what builds it. */
const CAMPUS_GRAPH = { get: getCampusGraph, set: () => {}, subscribe: indoorStore.subscribe };

/**
 * The campus graph with these buildings' insides, loading any not in yet. `ready` is false until
 * all of them (and the buildings their doors lead into) are in; a building with no indoor map is
 * ready at once. `building(poiId)` is a loaded building's nodes, edges and floor plans.
 */
export function useCampusGraph(...poiIds: (string | undefined)[]) {
  const { buildings, failed } = useStore(indoorStore);
  const graph = useStore(CAMPUS_GRAPH);
  const wanted = poiIds.filter(hasIndoorData);
  const key = wanted.join('|');
  useEffect(() => {
    for (const poiId of key ? key.split('|') : []) loadIndoor(poiId, { retry: true }).catch(() => {});
  }, [key]);
  const ready = wanted.every((poiId) => [poiId, ...INDOOR_BUILDINGS[poiId].links].every((id) => buildings.has(id) || failed.has(id)));
  /** A wanted building whose inside couldn't be downloaded, so the walk stops at its door. */
  const missing = wanted.some((poiId) => failed.has(poiId) && !buildings.has(poiId));
  return { graph, ready, missing, building: (poiId: string | undefined) => (poiId ? buildings.get(poiId) : undefined) };
}
