import { placeLabels } from '@/components/map/label-placement';
import { boot, bootConfig } from '@/components/map/map-boot';
import { getCoverSize } from '@/components/map/map-geometry';
import { labelCandidates } from '@/components/map/map-labels';
import { mapMarkup } from '@/components/map/map-markup';
import { fitViewport, getContentBounds, transformFromViewport } from '@/components/map/map-viewport';
import { CAMPUS_CORE_POI_IDS, CAMPUS_VIEWBOX } from '@/constants/campus';
import { CAMPUS_POIS } from '@/data/campus-pois';

/** As much of a page as the boot script touches: the map's frame, its drawing and its names. */
function page(width: number, height: number, pathname: string) {
  const element = (dataset: Record<string, string> = {}) => ({
    dataset,
    shown: false,
    attributes: {} as Record<string, string>,
    style: { transform: '', setProperty: () => {} },
    classList: { add() {} },
    setAttribute(name: string, value: string) {
      this.attributes[name] = value;
    },
  });
  const names = [...(mapMarkup('lower') + mapMarkup('upper')).matchAll(/<g class="m[^>]*>/g)].map(([tag]) => {
    const name = element({ label: /data-label="([^"]+)"/.exec(tag)?.[1] ?? '', at: /data-at="([^"]+)"/.exec(tag)![1] });
    name.classList.add = () => (name.shown = true);
    return name;
  });
  const surface = element();
  const svg = { ...element(), parentElement: surface };
  const frame = {
    ...element(),
    getBoundingClientRect: () => ({ width, height }),
    querySelector: () => svg,
    querySelectorAll: (selector: string) => names.filter((name) => (selector.includes(':not') ? !name.dataset.label : name.dataset.label)),
  };
  Object.assign(globalThis, { document: { querySelector: () => frame }, location: { pathname } });
  return { names, svg, surface };
}

describe('the pre-rendered map', () => {
  // Runs the function as the page does: from its text, with nothing else around it.
  const run = (config: ReturnType<typeof bootConfig>) => new Function('config', `return (${boot.toString()})(config)`)(JSON.parse(JSON.stringify(config)));

  it.each([
    [390, 603, '/mavigator/map', false],
    [360, 560, '/mavigator/map', false],
    [430, 860, '/mavigator/parking', true],
    [844, 330, '/mavigator/map', false],
  ])('lines up at %i x %i just as the app will', (width, height, pathname, lotsFirst) => {
    const { names, svg, surface } = page(width, height, pathname);
    expect(run(bootConfig())).toBe(true);

    const container = { width, height };
    const core = CAMPUS_POIS.filter((poi) => CAMPUS_CORE_POI_IDS.includes(poi.id));
    const { scale, translateX, translateY } = transformFromViewport(fitViewport(getContentBounds(core, []), container), container);
    const size = getCoverSize(container);
    const [x, y, zoom] = surface.style.transform.match(/-?\d+(\.\d+)?/g)!.map(Number);
    expect(x).toBeCloseTo(translateX, 3);
    expect(y).toBeCloseTo(translateY, 3);
    expect(zoom).toBeCloseTo(scale, 5);
    expect(Number(svg.attributes.width)).toBeCloseTo(size.width, 3);

    const unitPx = (size.width / CAMPUS_VIEWBOX.width) * scale;
    const fitting = placeLabels(labelCandidates(CAMPUS_POIS, lotsFirst, () => false), unitPx);
    const onScreen = (at: string) => {
      const [left, top] = at.split(' ').map(Number);
      return Math.abs(translateX + left * unitPx) < width / 2 + 90 && Math.abs(translateY + top * unitPx) < height / 2 + 90;
    };
    const expected = names.filter(({ dataset }) => (!dataset.label || fitting.has(dataset.label)) && onScreen(dataset.at));
    expect(names.filter((name) => name.shown).map((name) => name.dataset.at)).toEqual(expected.map((name) => name.dataset.at));
    expect(expected.length).toBeGreaterThan(15);
  });
});
