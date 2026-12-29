import { projectCoordinate } from '@/components/map/projection';
import { streetLabels } from '@/components/map/street-labels';
import { wrapLabel } from '@/components/map/label-placement';
import { CAMPUS_VIEWBOX } from '@/constants/campus';
import { isMotorcycleStall } from '@/constants/parking-permits';
import { CAMPUS_LOTS } from '@/data/campus-lots';
import { CLOSURES } from '@/data/closures';
import { CAMPUS_POIS } from '@/data/campus-pois';
import { CAMPUS_STREETS } from '@/data/campus-streets';
import type { Coordinate, PointOfInterest } from '@/types/map';

/**
 * The website's campus map as SVG text: every street, lot, building and name, once. The browser reads
 * it several times faster than React can build the same shapes one component at a time, and the page
 * built ahead of time carries it, so the map is there with the first paint.
 *
 * Nothing here depends on the theme, the zoom or what is selected. Those are CSS (map-style.ts) driven
 * by a few variables and class names that map-layers.web.tsx sets.
 */

/** Hundredths of a map unit, about 3 cm on the ground and a twentieth of a pixel at full zoom. */
const round = (value: number) => Math.round(value * 100) / 100;

/** A path's `d`, each point relative to the last: a third shorter than absolute points. */
function pathData(line: Coordinate[], closed: boolean): string {
  let [x, y] = [0, 0];
  let d = '';
  line.forEach((coordinate, i) => {
    const point = projectCoordinate(coordinate);
    const [nextX, nextY] = [round(point.x), round(point.y)];
    d += `${i === 0 ? 'M' : i === 1 ? 'l' : ' '}${round(nextX - x)} ${round(nextY - y)}`;
    [x, y] = [nextX, nextY];
  });
  return closed ? `${d}z` : d;
}
const outlines = (rings: Coordinate[][]) => rings.filter((ring) => ring.length >= 3).map((ring) => pathData(ring, true)).join('');

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;');

/**
 * A name (or dot) at a spot on the map. Names are in a layer of their own that isn't scaled with the map,
 * so `data-at` is its place in map units from the map's middle, for the script to work out where that is on
 * the screen (map-layers.web.tsx, and map-boot.ts for the first paint).
 */
function mark(at: { x: number; y: number }, attributes: string, inner: string): string {
  const x = round(at.x - CAMPUS_VIEWBOX.width / 2);
  const y = round(at.y - CAMPUS_VIEWBOX.height / 2);
  return `<g ${attributes} data-at="${x} ${y}">${inner}</g>`;
}

/** What each building shows: its abbreviation, else its name on up to two lines. */
export function poiLines(poi: PointOfInterest): string[] {
  return poi.abbreviation && poi.footprints.length > 0 ? [poi.abbreviation] : wrapLabel(poi.name);
}

/** Streets, then lots, then buildings, then what is closed over them all. */
function shapes(): string {
  const streets = CAMPUS_STREETS.filter((street) => street.path.length > 1).map((street) => pathData(street.path, false)).join('');
  const lots = CAMPUS_LOTS.map((lot) => {
    const shape = outlines(lot.footprints);
    return shape ? `<path class="lot" data-lot="${lot.id}" d="${shape}"/>` : '';
  });
  const buildings = CAMPUS_POIS.map((poi) => {
    const shape = outlines(poi.footprints);
    return shape ? `<path class="poi ${poi.category}" data-poi="${poi.id}" d="${shape}"/>` : '';
  });
  const closed = CLOSURES.map((closure) => `<path class="closed" d="${pathData(closure.area, true)}"/>`);
  return `<path class="roads" d="${streets}"/>${lots.join('')}${buildings.join('')}${closed.join('')}`;
}

/** The names a route is drawn over: lots (a motorcycle stall is only a dot) and streets. */
function lowerNames(): string {
  const lots = CAMPUS_LOTS.filter((lot) => outlines(lot.footprints)).map((lot) => {
    const at = projectCoordinate(lot.labelAt ?? lot.coordinate);
    return isMotorcycleStall(lot.id)
      ? mark(at, `class="m dot" data-lot="${lot.id}"`, '<circle r="4"/>')
      : mark(at, `class="m" data-lot="${lot.id}" data-label="${lot.id}"`, `<text alignment-baseline="middle">${escape(lot.label)}</text>`);
  });
  const streets = streetLabels(CAMPUS_STREETS).map(({ text, angle, ...at }) =>
    mark(at, 'class="m street"', `<text transform="rotate(${round(angle)})" alignment-baseline="central">${escape(text)}</text>`)
  );
  return lots.join('') + streets.join('');
}

/** The names drawn over a route, so they stay readable: the buildings. */
function upperNames(): string {
  return CAMPUS_POIS.map((poi) => {
    const lines = poiLines(poi);
    const dot = poi.footprints.length === 0;
    // Lines of 1.15 em centered on the spot, or under the dot.
    const first = dot ? 'dy="1.6em"' : `dy="${round(0.35 - ((lines.length - 1) * 1.15) / 2)}em"`;
    const text = lines.map((line, i) => (i === 0 ? `<tspan x="0" ${first}>` : '<tspan x="0" dy="1.15em">') + `${escape(line)}</tspan>`).join('');
    const code = lines.length === 1 && poi.abbreviation;
    return mark(
      projectCoordinate(poi.labelAt ?? poi.coordinate),
      `class="m name${code ? ' code' : ''}${dot ? ' spot' : ''}" data-poi="${poi.id}" data-label="${poi.id}"`,
      `${dot ? `<circle class="${poi.category}" r="4"/>` : ''}<text>${text}</text>`
    );
  }).join('');
}

const PARTS = { shapes, lower: lowerNames, upper: upperNames };
export type MapPart = keyof typeof PARTS;
const built: Partial<Record<MapPart, string>> = {};
export const mapMarkup = (part: MapPart) => (built[part] ??= PARTS[part]());
