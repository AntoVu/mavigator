import { byImportance, labelSize } from '@/components/map/label-placement';
import { labelCandidates, NAME_REACH_PX } from '@/components/map/map-labels';
import { mapMarkup } from '@/components/map/map-markup';
import { FIT_PADDING, getContentBounds } from '@/components/map/map-viewport';
import { MAX_SCALE, MIN_SCALE } from '@/components/map/map-geometry';
import { CAMPUS_CORE_POI_IDS, CAMPUS_VIEWBOX } from '@/constants/campus';
import { CAMPUS_POIS } from '@/data/campus-pois';

/**
 * Lines up the pre-rendered map with the phone's screen before its first paint, and shows it instead of
 * the loading screen: +html.tsx puts this in the page as a script, after the map. The app then starts
 * underneath and takes over without anything moving, because this does what CampusMapView does for a first
 * view (fitViewport, transformFromViewport and placeLabels; map-boot.test.ts holds the two together).
 *
 * Runs as text, before any app code: everything `boot` uses must be inside it or in `config`.
 */
export type BootConfig = {
  viewBox: { width: number; height: number };
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
  minScale: number;
  maxScale: number;
  padding: number;
  /** How far past the screen's edge a name can be and still reach in. */
  reach: number;
  /**
   * The names, most important first: which `[data-label]` it is in the page, then half its width and
   * height in tenths of a pixel. One flat list for the Map tab and one for the Parking tab.
   */
  labels: number[][];
};

export function boot(config: BootConfig) {
  const frame = document.querySelector<HTMLElement>('[data-campus="frame"]');
  const svg = frame && frame.querySelector<SVGElement>('svg.campus:not(.names)');
  const surface = svg && (svg.parentElement as HTMLElement);
  if (!frame || !svg || !surface) return false;
  const box = frame.getBoundingClientRect();
  if (box.width <= 0 || box.height <= 0) return false;

  const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);
  const { viewBox, bounds, minScale, maxScale, padding, reach } = config;
  const cover = Math.max(box.width / viewBox.width, box.height / viewBox.height);
  const fit = Math.min(
    (box.width - padding * 2) / Math.max(bounds.maxX - bounds.minX, 1),
    (box.height - padding * 2) / Math.max(bounds.maxY - bounds.minY, 1)
  );
  const scale = clamp(clamp(fit, minScale * cover, maxScale * cover) / cover, minScale, maxScale);
  const width = viewBox.width * cover;
  const height = viewBox.height * cover;
  const maxX = Math.max(0, (width * scale - box.width) / 2);
  const maxY = Math.max(0, (height * scale - box.height) / 2);
  const x = clamp(-((bounds.minX + bounds.maxX) / 2 / viewBox.width - 0.5) * width * scale, -maxX, maxX);
  const y = clamp(-((bounds.minY + bounds.maxY) / 2 / viewBox.height - 0.5) * height * scale, -maxY, maxY);
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  surface.style.transform = `translateX(${x}px) translateY(${y}px) scale(${scale})`;
  const unit = cover * scale;
  svg.style.setProperty('--u', String(unit));
  const show = (name: SVGElement) => {
    const [atX, atY] = (name.dataset.at || '').split(' ').map(Number);
    const left = box.width / 2 + x + atX * unit;
    const top = box.height / 2 + y + atY * unit;
    if (left < -reach || left > box.width + reach || top < -reach || top > box.height + reach) return;
    name.style.transform = `translate(${left}px, ${top}px)`;
    name.classList.add('show');
  };

  // placeLabels: the most important name takes its spot, and one that would overlap it stays off.
  const taken: number[][] = [];
  const parking = location.pathname.indexOf('/parking') !== -1;
  const names = frame.querySelectorAll<SVGElement>('[data-label]');
  const order = config.labels[parking ? 1 : 0];
  for (let i = 0; i < order.length; i += 3) {
    const name = names[order[i]];
    const [atX, atY] = (name.dataset.at || '').split(' ').map(Number);
    const halfWidth = order[i + 1] / 10 / unit;
    const halfHeight = order[i + 2] / 10 / unit;
    const rect = [atX - halfWidth, atX + halfWidth, atY - halfHeight, atY + halfHeight];
    if (taken.some((other) => rect[0] < other[1] && rect[1] > other[0] && rect[2] < other[3] && rect[3] > other[2])) continue;
    taken.push(rect);
    show(name);
  }
  // Street names and motorcycle stalls are always there.
  frame.querySelectorAll<SVGElement>('.m:not([data-label])').forEach(show);
  return true;
}

export function bootConfig(): BootConfig {
  // In page order: the lots' names are in the lower layer, the buildings' in the upper one.
  const page = [...(mapMarkup('lower') + mapMarkup('upper')).matchAll(/data-label="([^"]+)"/g)].map((match) => match[1]);
  return {
    viewBox: CAMPUS_VIEWBOX,
    bounds: getContentBounds(CAMPUS_POIS.filter((poi) => CAMPUS_CORE_POI_IDS.includes(poi.id)), []),
    minScale: MIN_SCALE,
    maxScale: MAX_SCALE,
    padding: FIT_PADDING,
    reach: NAME_REACH_PX,
    labels: [false, true].map((lotsFirst) =>
      byImportance(labelCandidates(CAMPUS_POIS, lotsFirst, () => false)).flatMap((label) => {
        const { halfWidth, halfHeight } = labelSize(label);
        return page.includes(label.id) ? [page.indexOf(label.id), Math.round(halfWidth * 10), Math.round(halfHeight * 10)] : [];
      })
    ),
  };
}
