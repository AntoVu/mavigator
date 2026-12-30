/**
 * Joins the paths already in src/data/campus-walkways.ts (see join.ts), for when there is no OpenStreetMap
 * download at hand: `npm run join:paths`. `npm run import:osm` does the same on fresh data, so this is only
 * for data an older import wrote.
 */
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { CLOSURES } from '../../src/data/closures.ts';
import { CAMPUS_LOTS } from '../../src/data/campus-lots.ts';
import { CAMPUS_POIS } from '../../src/data/campus-pois.ts';
import { CAMPUS_STREETS } from '../../src/data/campus-streets.ts';
import { WALKWAY_EDGES, WALKWAY_NODES } from '../../src/data/campus-walkways.ts';
import { MAP_DOORS } from '../../src/data/map-doors.ts';
import { CLOSED_LOT_IDS, GARAGE_LOT_IDS, PATH_BARRIERS, QUIET_STREETS } from '../../src/data/path-barriers.ts';
import { GONE_PATHS, TRACED_PATHS } from '../../src/data/traced-paths.ts';
import { joinPaths } from './join.ts';
import { addTraced } from './traced.ts';
import { walkwaysFile } from './walkways-file.ts';

const FILE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../src/data/campus-walkways.ts');

if (WALKWAY_EDGES.some((edge) => edge.area)) {
  console.error('These paths are already joined. To redo it, get the file an import wrote (git checkout) or run import:osm.');
  process.exit(1);
}
const at = new Map(WALKWAY_NODES.map((node) => [node.id, node.coordinate]));
const entranceOf = new Map(WALKWAY_NODES.flatMap((node) => (node.entranceOf ? [[node.id, node.entranceOf] as const] : [])));
const seams = CLOSURES.map((closure) => closure.area);
const traced = addTraced({
  nodes: WALKWAY_NODES.map(({ id, coordinate }) => ({ id, coordinate })),
  edges: WALKWAY_EDGES.map((edge) => ({
    id: edge.id,
    fromNodeId: edge.fromNodeId,
    toNodeId: edge.toNodeId,
    distanceMeters: edge.distanceMeters,
    path: edge.path ?? [at.get(edge.fromNodeId)!, at.get(edge.toNodeId)!],
  })),
  paths: TRACED_PATHS.map((path) => path.line),
  gone: GONE_PATHS.map((path) => path.points),
  doors: MAP_DOORS,
  seams,
});
for (const [id, poiId] of traced.entranceOf) entranceOf.set(id, poiId);
const withDoors = new Set(entranceOf.values());
const joined = joinPaths({
  nodes: traced.nodes,
  edges: traced.edges,
  doorIds: new Set(entranceOf.keys()),
  doorless: CAMPUS_POIS.filter((poi) => !withDoors.has(poi.id)).map((poi) => ({ id: poi.id, outlines: poi.footprints })),
  solids: [
    ...CAMPUS_POIS.flatMap((poi) => poi.footprints),
    ...CAMPUS_LOTS.filter((lot) => GARAGE_LOT_IDS.includes(lot.id)).flatMap((lot) => lot.footprints),
  ],
  lots: CAMPUS_LOTS.filter((lot) => !CLOSED_LOT_IDS.includes(lot.id)).flatMap((lot) => lot.footprints),
  quiet: CAMPUS_STREETS.filter((street) => QUIET_STREETS.includes(street.name)).map((street) => street.path),
  barriers: [...CAMPUS_STREETS.map((street) => street.path), ...PATH_BARRIERS.map((barrier) => barrier.line), ...seams.map((area) => [...area, area[0]])],
});
await writeFile(process.env.OUT ?? FILE, walkwaysFile(joined, entranceOf));
console.log(
  `added ${traced.added} traced paths (${traced.known.length} already mapped) and ${traced.entranceOf.size} doors, joined ${joined.gaps} gaps, made ${joined.crossings} parking-lot crossings and ${joined.doors} door links: ` +
    `${WALKWAY_NODES.length} -> ${joined.nodes.length} nodes, ${WALKWAY_EDGES.length} -> ${joined.edges.length} edges`
);
