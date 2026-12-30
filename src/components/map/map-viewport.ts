import { getCoverSize, getMaxTranslate, MAX_SCALE, MIN_SCALE } from '@/components/map/map-geometry';
import { projectPath } from '@/components/map/projection';
import { CAMPUS_VIEWBOX } from '@/constants/campus';
import type { CampusLot, PointOfInterest } from '@/types/map';

type Size = { width: number; height: number };

/** A rectangle in map (viewBox) units. */
export type MapBounds = { minX: number; maxX: number; minY: number; maxY: number };

/** The map's on-screen pan/zoom: what the gestures drive, in the container's pixels. */
export type MapTransform = { scale: number; translateX: number; translateY: number };

/**
 * A pan/zoom that does not depend on the container's size, so two maps in
 * differently sized containers (Map and Parking tabs) can show the same place.
 * `pxPerUnit` is the magnification (screen pixels per map unit); `centerX/Y`
 * is the map point at the container's center, as 0..1 fractions of the viewBox.
 */
export type MapViewport = { pxPerUnit: number; centerX: number; centerY: number };

/** Room left around whatever the map opens on, in pixels. */
export const FIT_PADDING = 40;

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

/** Bounds of everything that has been traced (lots and building outlines), in map units. */
export function getContentBounds(pois: PointOfInterest[], lots: CampusLot[]): MapBounds {
  const points = [
    ...lots.flatMap((lot) => lot.footprints.flatMap(projectPath)),
    ...pois.flatMap((poi) =>
      poi.footprints.length > 0 ? poi.footprints.flatMap(projectPath) : projectPath([poi.coordinate])
    ),
  ];
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minY: Math.min(...ys),
    maxY: Math.max(...ys),
  };
}

/**
 * The viewport that centers `bounds` and zooms in as far as fits the container
 * (leaving padding around the outermost shapes and their labels), within the
 * usual MIN/MAX zoom limits.
 */
export function fitViewport(bounds: MapBounds, container: Size, padding = FIT_PADDING): MapViewport {
  const cover = getCoverSize(container).width / CAMPUS_VIEWBOX.width;
  const fitPxPerUnit = Math.min(
    (container.width - padding * 2) / Math.max(bounds.maxX - bounds.minX, 1),
    (container.height - padding * 2) / Math.max(bounds.maxY - bounds.minY, 1)
  );
  return {
    pxPerUnit: clamp(fitPxPerUnit, MIN_SCALE * cover, MAX_SCALE * cover),
    centerX: (bounds.minX + bounds.maxX) / 2 / CAMPUS_VIEWBOX.width,
    centerY: (bounds.minY + bounds.maxY) / 2 / CAMPUS_VIEWBOX.height,
  };
}

/** How close a search's fly-to zooms at most, as a scale (1 = the map covering the container). */
const FOCUS_SCALE = 2.5;
/** Room left around the building, so its neighbors show and say where it is. */
const FOCUS_PADDING = 90;

/**
 * Where to fly when a search picks a building: centered on it, zoomed in until it fits with its
 * neighbors around it, but no closer than a comfortable close-up, and never further out than `current`.
 */
export function focusViewport(poi: PointOfInterest, current: MapViewport | null, container: Size): MapViewport {
  const fit = fitViewport(getContentBounds([poi], []), container, FOCUS_PADDING);
  const cover = getCoverSize(container).width / CAMPUS_VIEWBOX.width;
  return { ...fit, pxPerUnit: Math.max(current?.pxPerUnit ?? 0, Math.min(fit.pxPerUnit, FOCUS_SCALE * cover)) };
}

/** A short route still leaves its neighborhood in view. */
const CLOSEST_FIT = 4;

/** How much of the map's frame other things cover, in pixels: a panel at the left, chips on top, a sheet below. */
export type MapInsets = { top: number; left: number; bottom: number };

/**
 * The pan/zoom that shows `bounds` in the part of the container nothing covers, no closer than
 * CLOSEST_FIT. For a route, which should be seen whole beside its panel or above its drawer.
 */
export function fitInView(bounds: MapBounds, container: Size, insets: MapInsets, padding: number, closest = CLOSEST_FIT): MapTransform {
  const base = getCoverSize(container);
  const cover = base.width / CAMPUS_VIEWBOX.width;
  const open = { width: container.width - insets.left, height: container.height - insets.top - insets.bottom };
  const pxPerUnit = Math.min(
    (open.width - padding * 2) / Math.max(bounds.maxX - bounds.minX, 1),
    (open.height - padding * 2) / Math.max(bounds.maxY - bounds.minY, 1),
    closest * cover
  );
  const at = transformFromViewport(
    {
      pxPerUnit,
      centerX: (bounds.minX + bounds.maxX) / 2 / CAMPUS_VIEWBOX.width,
      centerY: (bounds.minY + bounds.maxY) / 2 / CAMPUS_VIEWBOX.height,
    },
    container
  );
  return pannedBy(at, insets.left / 2, (insets.top - insets.bottom) / 2, container);
}

/** `transform` moved by so many pixels, as far as the map's edges allow. */
export function pannedBy(transform: MapTransform, x: number, y: number, container: Size): MapTransform {
  const base = getCoverSize(container);
  const max = getMaxTranslate(transform.scale, base.width, base.height, container.width, container.height);
  return {
    scale: transform.scale,
    translateX: clamp(transform.translateX + x, -max.x, max.x),
    translateY: clamp(transform.translateY + y, -max.y, max.y),
  };
}

/** The least pan that brings `bounds` out from under whatever `insets` covers, with a margin; no zoom, and none if it already shows. */
export function revealed(bounds: MapBounds, transform: MapTransform, container: Size, insets: MapInsets, margin = 24): MapTransform {
  const base = getCoverSize(container);
  const unit = (base.width / CAMPUS_VIEWBOX.width) * transform.scale;
  const left = container.width / 2 + transform.translateX + (bounds.minX - CAMPUS_VIEWBOX.width / 2) * unit;
  const top = container.height / 2 + transform.translateY + (bounds.minY - CAMPUS_VIEWBOX.height / 2) * unit;
  const need = (low: number, size: number, from: number, to: number) => {
    // Bigger than the room there is: its middle in the middle.
    if (size > to - from) return (from + to) / 2 - (low + size / 2);
    return low < from ? from - low : low + size > to ? to - low - size : 0;
  };
  return pannedBy(
    transform,
    need(left, (bounds.maxX - bounds.minX) * unit, insets.left + margin, container.width - margin),
    need(top, (bounds.maxY - bounds.minY) * unit, insets.top + margin, container.height - insets.bottom - margin),
    container
  );
}

/**
 * A viewBox (in map units) that shows `bounds` plus `margin`, widened in one direction to the
 * container's shape so it fills the container exactly. How the indoor map zooms to one building.
 */
export function fitViewBox(bounds: MapBounds, container: Size, margin: number) {
  let width = bounds.maxX - bounds.minX + margin * 2;
  let height = bounds.maxY - bounds.minY + margin * 2;
  const aspect = Math.max(container.width, 1) / Math.max(container.height, 1);
  if (width / height < aspect) width = height * aspect;
  else height = width / aspect;
  return {
    x: (bounds.minX + bounds.maxX) / 2 - width / 2,
    y: (bounds.minY + bounds.maxY) / 2 - height / 2,
    width,
    height,
  };
}

/** The container-independent description of what `transform` is showing in `container`. */
export function viewportFromTransform(transform: MapTransform, container: Size): MapViewport {
  const base = getCoverSize(container);
  return {
    pxPerUnit: (transform.scale * base.width) / CAMPUS_VIEWBOX.width,
    centerX: 0.5 - transform.translateX / (transform.scale * base.width),
    centerY: 0.5 - transform.translateY / (transform.scale * base.height),
  };
}

/** The pan/zoom that shows `viewport` in `container`, kept within the map's zoom and pan limits. */
export function transformFromViewport(viewport: MapViewport, container: Size): MapTransform {
  const base = getCoverSize(container);
  const scale = clamp(
    (viewport.pxPerUnit * CAMPUS_VIEWBOX.width) / base.width,
    MIN_SCALE,
    MAX_SCALE
  );
  const max = getMaxTranslate(scale, base.width, base.height, container.width, container.height);
  return {
    scale,
    translateX: clamp(-(viewport.centerX - 0.5) * base.width * scale, -max.x, max.x),
    translateY: clamp(-(viewport.centerY - 0.5) * base.height * scale, -max.y, max.y),
  };
}

/**
 * Remembers the last viewport so every map in the app shows the same place.
 * Empty until a map first decides where to start. Plain closures (like
 * createTapGuard) so a test can make its own instance.
 */
export function createViewportStore() {
  let viewport: MapViewport | null = null;

  return {
    get() {
      return viewport;
    },
    set(next: MapViewport) {
      viewport = next;
    },
    /** The remembered viewport, or `init()`'s result (which is then remembered) if there is none yet. */
    getOrInit(init: () => MapViewport) {
      viewport ??= init();
      return viewport;
    },
  };
}

export const mapViewportStore = createViewportStore();
