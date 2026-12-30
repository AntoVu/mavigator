import type { WalkGraph } from '@/routing/graph';
import type { MapNode } from '@/types/map';

/** Room numbers are typed by hand, so "205a" and " 205A" are the same room as "205A". */
const normalize = (room: string) => room.replace(/\s+/g, '').toUpperCase();

/** Every room's door by building and number, listed once per graph (a graph never changes). */
const doorsOf = new WeakMap<WalkGraph, Map<string, MapNode>>();
function doors(graph: WalkGraph): Map<string, MapNode> {
  let known = doorsOf.get(graph);
  if (!known) {
    known = new Map();
    for (const node of graph.index.nodes) {
      if (node.room === undefined || node.poiId === undefined) continue;
      const key = `${node.poiId}|${normalize(node.room)}`;
      // A room with several doors goes by its first.
      if (!known.has(key)) known.set(key, node);
    }
    doorsOf.set(graph, known);
  }
  return known;
}

/** The door node of a room in a building, or null when that room is not mapped indoors. */
export function findRoomNode(graph: WalkGraph, poiId: string, room: string): MapNode | null {
  const wanted = normalize(room);
  return (wanted && doors(graph).get(`${poiId}|${wanted}`)) || null;
}
