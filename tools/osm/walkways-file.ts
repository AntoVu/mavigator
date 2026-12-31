import type { Coordinate } from '../../src/types/map.ts';
import type { JoinResult } from './join.ts';
import { simplifyPath } from './transform.ts';

const BANNER = `/**
 * GENERATED FILE -- do not edit by hand. Rebuild with \`npm run import:osm\`.
 * Hand-maintained names, abbreviations and lot ids live in src/data/map-labels.ts.
 *
 * Geometry (c) OpenStreetMap contributors, made available under the Open Database
 * License (ODbL). https://www.openstreetmap.org/copyright
 */`;

/**
 * Walkway edge shapes are only ever drawn, never measured against -- edge length is summed
 * before thinning -- so they tolerate a coarser pass. At campus zoom this is well under a
 * pixel, and it is what keeps the generated graph a sane size for Metro to parse.
 */
export const WALKWAY_SIMPLIFY_METERS = 2.5;

const round6 = (n: number) => Math.round(n * 1e6) / 1e6;
/** To the decimeter: finer than anyone walks, and a digit less for every edge in the download. */
const round1 = (n: number) => Math.round(n * 10) / 10;
const fmt = (c: Coordinate) => `{ lat: ${round6(c.lat)}, lng: ${round6(c.lng)} }`;

/**
 * src/data/campus-walkways.ts, for import.mts and join.mts. `entranceOf` is the building each public door is in.
 * Every id is a letter and a number, new nodes counting on from the old: the build packs a column of those into
 * a fraction of the size of any other (tools/pack). Indoor data names doors by node id, so those never change.
 */
export function walkwaysFile({ nodes, edges, beside }: JoinResult, entranceOf: ReadonlyMap<string, string>): string {
  const next = 1 + Math.max(-1, ...nodes.flatMap(({ id }) => (/^n\d+$/.test(id) ? [Number(id.slice(1))] : [])));
  const renamed = new Map(nodes.filter(({ id }) => !/^n\d+$/.test(id)).map(({ id }, i) => [id, `n${next + i}`]));
  const nameOf = (id: string) => renamed.get(id) ?? id;
  const nodeLines = nodes.map((node) => {
    const door = entranceOf.get(node.id);
    const near = beside.get(node.id);
    return `  { id: '${nameOf(node.id)}', coordinate: ${fmt(node.coordinate)}${door ? `, entranceOf: '${door}'` : ''}${near ? `, beside: [${near.map((id) => `'${id}'`).join(', ')}]` : ''} },`;
  });
  // One line per edge: there are thousands, and the vertical form triples the file for no
  // added clarity -- these are generated rows, not code anyone reads top to bottom.
  const edgeLines = edges.map((edge, i) => {
    const head =
      `  { id: 'e${i}', fromNodeId: '${nameOf(edge.fromNodeId)}', toNodeId: '${nameOf(edge.toNodeId)}', ` +
      `distanceMeters: ${Math.max(0.1, round1(edge.distanceMeters))}, walkable: true${edge.area ? ', area: true' : ''}`;
    // A two-point path is just the two node coordinates, which the reader already has.
    const shape = simplifyPath(edge.path, WALKWAY_SIMPLIFY_METERS);
    if (shape.length <= 2) return `${head} },`;
    return `${head}, path: [${shape.map(fmt).join(', ')}] },`;
  });
  // In parts: TypeScript gives up on typing one list of this many literals.
  const list = (name: string, type: string, lines: string[]) => {
    const parts = Array.from({ length: Math.ceil(lines.length / 1000) }, (_, i) => lines.slice(i * 1000, (i + 1) * 1000));
    return `export const ${name}: ${type}[] = ([] as ${type}[]).concat(\n${parts.map((part) => `[\n${part.join('\n')}\n]`).join(', ')});\n`;
  };
  return (
    `import type { MapEdge, MapNode } from '@/types/map';\n\n${BANNER}\n` +
    `/**\n * The walkable outdoor graph. Only junctions are nodes: a run of shape points between two\n` +
    ` * junctions collapses into one edge, with the shape kept on \`edge.path\` for drawing. tools/osm/join.ts\n` +
    ` * joined the paths; \`area\` is an open parking lot.\n */\n` +
    `${list('WALKWAY_NODES', 'MapNode', nodeLines)}\n${list('WALKWAY_EDGES', 'MapEdge', edgeLines)}`
  );
}
