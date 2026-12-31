import { stepAt, type GraphStep, type WalkGraph } from '@/routing/graph';

/**
 * Dijkstra's shortest path over the walkway graph -- the "path finding algorithm like
 * Dijkstra" the inception document's UC-02 calls for.
 *
 * Costs are real distances in meters, not hop counts, so a route of two long edges correctly
 * loses to one of three short ones. An edge can cost more than it measures (`costMeters`, e.g.
 * cutting through a room): the search follows cost, while the distances it reports stay the
 * meters actually walked.
 */

export type PathResult = {
  /** Every node passed through, start and destination included. */
  nodeIds: string[];
  /** The edges walked, in order. One shorter than `nodeIds`. */
  edgeIds: string[];
  totalDistanceMeters: number;
};

/**
 * A binary min-heap of node numbers keyed on cost, in two flat arrays kept between searches. Moving a
 * hole up or down (instead of swapping) keeps equal costs in the order a plain swap heap would.
 */
let heapNode = new Int32Array(1024);
let heapCost = new Float64Array(1024);
let heapSize = 0;

function push(node: number, cost: number): void {
  if (heapSize === heapNode.length) {
    const nodes = new Int32Array(heapSize * 2);
    const costs = new Float64Array(heapSize * 2);
    nodes.set(heapNode);
    costs.set(heapCost);
    heapNode = nodes;
    heapCost = costs;
  }
  let index = heapSize++;
  while (index > 0) {
    const parent = (index - 1) >> 1;
    if (heapCost[parent] <= cost) break;
    heapNode[index] = heapNode[parent];
    heapCost[index] = heapCost[parent];
    index = parent;
  }
  heapNode[index] = node;
  heapCost[index] = cost;
}

/** Drops the top; read it from heapNode[0] and heapCost[0] first. */
function dropTop(): void {
  heapSize--;
  if (heapSize === 0) return;
  const node = heapNode[heapSize];
  const cost = heapCost[heapSize];
  let index = 0;
  for (;;) {
    const left = index * 2 + 1;
    if (left >= heapSize) break;
    const right = left + 1;
    const smaller = right < heapSize && heapCost[right] < heapCost[left] ? right : left;
    if (heapCost[smaller] >= cost) break;
    heapNode[index] = heapNode[smaller];
    heapCost[index] = heapCost[smaller];
    index = smaller;
  }
  heapNode[index] = node;
  heapCost[index] = cost;
}

/**
 * `allowRestricted`: also go through staff-only doors (MapEdge.access), off unless asked for.
 * `edgeCost`: what a step costs instead of its `costMeters` (crowded walkways, foot-traffic.ts).
 */
export type SearchOptions = { allowRestricted?: boolean; edgeCost?: (step: GraphStep) => number };

/** Somewhere to leave from: a node, and what was already walked (and paid) to get to it. */
export type SearchStart = { nodeId: string; meters: number; cost: number };

// One set of working arrays for every search, sized to the largest graph so far. A slot counts only
// when `stamp` says this search wrote it, so nothing has to be cleared in between.
let costTo = new Float64Array(0);
let metersTo = new Float64Array(0);
let reachedBy = new Int32Array(0);
let cameFrom = new Int32Array(0);
let stamp = new Uint32Array(0);
let settled = new Uint32Array(0);
let target = new Uint32Array(0);
let searchCount = 0;

/**
 * Dijkstra from `starts`, stopping early at the first of `targets` when given. Leaves the meters
 * walked to each node, and how it was reached, in the arrays above. Returns the node number reached,
 * or -1.
 */
function search(graph: WalkGraph, starts: SearchStart[], targets: number[] | null, options: SearchOptions): number {
  const { index } = graph;
  const { firstStep, nextStep, stepTo, stepMeters, stepCost, stepStaff, deadEnd, numberOf } = index;
  if (stamp.length < index.nodes.length) {
    const size = index.nodes.length * 2;
    costTo = new Float64Array(size);
    metersTo = new Float64Array(size);
    reachedBy = new Int32Array(size);
    cameFrom = new Int32Array(size);
    stamp = new Uint32Array(size);
    settled = new Uint32Array(size);
    target = new Uint32Array(size);
    searchCount = 0;
  }
  const now = ++searchCount;
  if (targets) for (const node of targets) target[node] = now;
  heapSize = 0;
  for (const { nodeId, meters, cost } of starts) {
    const node = numberOf.get(nodeId)!;
    if (stamp[node] === now && costTo[node] <= cost) continue;
    stamp[node] = now;
    costTo[node] = cost;
    metersTo[node] = meters;
    reachedBy[node] = -1;
    push(node, cost);
  }

  const { allowRestricted, edgeCost } = options;
  while (heapSize > 0) {
    const node = heapNode[0];
    const cost = heapCost[0];
    dropTop();
    // The heap has no decrease-key, so a node can be queued more than once at different
    // costs. The first time it comes off the heap is its best one; ignore the rest.
    if (settled[node] === now) continue;
    settled[node] = now;
    if (targets && target[node] === now) return node;

    for (let step = firstStep[node]; step !== -1; step = nextStep[step]) {
      const to = stepTo[step];
      if (settled[to] === now || (stepStaff[step] === 1 && !allowRestricted)) continue;
      // Most rooms are dead ends: the only way on is back here. Only a search for that very node goes in.
      // (A one-way door also has a single way on, but not back here, so the neighbor is checked.)
      if (targets && deadEnd[to] === 1 && target[to] !== now && (firstStep[to] === -1 || stepTo[firstStep[to]] === node)) continue;
      const next = cost + (edgeCost ? edgeCost(stepAt(index, step)) : stepCost[step]);
      if (stamp[to] === now && next >= costTo[to]) continue;
      stamp[to] = now;
      costTo[to] = next;
      metersTo[to] = metersTo[node] + stepMeters[step];
      reachedBy[to] = step;
      cameFrom[to] = node;
      push(to, next);
    }
  }
  return -1;
}

const listed = (ids: string | string[]) => (Array.isArray(ids) ? ids : [ids]);
const startsAt = (graph: WalkGraph, from: string | string[] | SearchStart[]): SearchStart[] =>
  (listed(from as string[]) as (string | SearchStart)[])
    .map((start) => (typeof start === 'string' ? { nodeId: start, meters: 0, cost: 0 } : start))
    .filter((start) => graph.nodeById.has(start.nodeId));

/**
 * The cheapest walk between two nodes, or null when the graph offers no way through. Either end
 * can be several nodes (a building's doors): the walk then leaves from, or stops at, whichever
 * is nearest.
 */
export function shortestPath(
  graph: WalkGraph,
  from: string | string[] | SearchStart[],
  to: string | string[],
  options: SearchOptions = {}
): PathResult | null {
  const { nodes, numberOf, stepEdge } = graph.index;
  const starts = startsAt(graph, from);
  const targets = listed(to).map((id) => numberOf.get(id)).filter((node) => node !== undefined);
  if (starts.length === 0 || targets.length === 0) return null;

  const reached = search(graph, starts, targets, options);
  if (reached === -1) return null;

  const nodeIds = [nodes[reached].id];
  const edgeIds: string[] = [];
  // Starts were reached by no step, so the walk back stops at whichever one the path left from.
  for (let node = reached; reachedBy[node] !== -1; node = cameFrom[node]) {
    edgeIds.push(stepEdge[reachedBy[node]].id);
    nodeIds.push(nodes[cameFrom[node]].id);
  }
  nodeIds.reverse();
  edgeIds.reverse();

  return { nodeIds, edgeIds, totalDistanceMeters: metersTo[reached] };
}

/**
 * Walking distance from one node (or the nearest of several) to every node it can reach, along
 * each one's cheapest way.
 *
 * Same search as `shortestPath` without an early exit. Ranking parking lots by how far they
 * are from a class needs one of these from the class, rather than one full search per lot --
 * a single pass answers for all of them at once.
 */
export function shortestPathTree(graph: WalkGraph, from: string | string[]): Map<string, number> {
  const meters = new Map<string, number>();
  const starts = startsAt(graph, from);
  if (starts.length === 0) return meters;
  search(graph, starts, null, {});
  const { nodes } = graph.index;
  for (let node = 0; node < nodes.length; node++) if (settled[node] === searchCount) meters.set(nodes[node].id, metersTo[node]);
  return meters;
}
