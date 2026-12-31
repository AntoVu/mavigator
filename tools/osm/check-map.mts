/**
 * `npm run check:map`: what on the campus map needs a person to look at it. Changes nothing. Run it at the start of a
 * semester, and when UTA posts a new parking map (developer_documents/MAP_UPKEEP.md). Exits 1 when a closure is due a
 * look or a building can't be reached.
 */
import { stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { CAMPUS_POIS } from '../../src/data/campus-pois.ts';
import { WALKWAY_NODES } from '../../src/data/campus-walkways.ts';
import { CLOSURES } from '../../src/data/closures.ts';
import { closuresDue, reach } from './check-map.ts';

const CACHE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'cache');
const DAY = 24 * 60 * 60 * 1000;
const today = new Date();

const due = closuresDue(CLOSURES, today);
console.log(`Closures: ${CLOSURES.length}, ${due.length} due a look`);
for (const closure of CLOSURES) {
  console.log(`  ${due.includes(closure) ? 'LOOK' : 'ok  '} ${closure.name}, check by ${closure.checkBy}\n         ${closure.source}`);
}

const { noDoors, unreachable } = reach(CAMPUS_POIS, WALKWAY_NODES);
console.log(`\nBuildings with no path to them: ${unreachable.length}`);
for (const name of unreachable) console.log(`  LOOK ${name}`);
console.log(`\nBuildings with no door on the map, so a walk ends beside them: ${noDoors.length}`);
if (noDoors.length) console.log(`  ${noDoors.join(', ')}`);

const download = await stat(CACHE).catch(() => null);
console.log(
  download
    ? `\nOpenStreetMap was downloaded here ${Math.floor((today.getTime() - download.mtimeMs) / DAY)} days ago. \`npm run import:osm -- --refresh\` gets today's.`
    : '\nOpenStreetMap has not been downloaded on this computer. `npm run import:osm -- --refresh` gets it.'
);
if (due.length || unreachable.length) process.exit(1);
