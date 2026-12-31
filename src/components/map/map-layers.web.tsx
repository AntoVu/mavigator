import { useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import { StyleSheet } from 'react-native';
import Animated from 'react-native-reanimated';

import type { MapCanvasProps, MapLayerProps } from '@/components/map/map-layers';
import { NAME_REACH_PX } from '@/components/map/map-labels';
import { mapMarkup, type MapPart } from '@/components/map/map-markup';
import { CAMPUS_VIEWBOX } from '@/constants/campus';
import { CAMPUS_LOTS } from '@/data/campus-lots';
import { useHasHydrated } from '@/hooks/use-has-hydrated';

/**
 * The campus map's shapes and names for the website: one piece of ready-made SVG (map-markup.ts) that
 * React never looks inside. What changes (a lot's color, a route's ends, which names fit) is set on the
 * elements directly, only where it differs. Phones' native builds draw map-layers.tsx instead.
 *
 * The names are in layers of their own that move but never scale. A browser lays text out again whenever
 * its size on the page changes, so keeping names one size inside a drawing being scaled cost more in each
 * frame of a pinch than everything else together.
 */
const useBrowserLayoutEffect = typeof window === 'undefined' ? () => {} : useLayoutEffect;

function StaticLayer({ part, className, apply, onClick }: { part: MapPart; className: string; apply: (layer: SVGGElement) => void; onClick?: (event: MouseEvent) => void }) {
  const ref = useRef<SVGGElement>(null);
  const hydrated = useHasHydrated();
  // While hydrating, the page already holds the markup: an empty string leaves it be (React keeps a
  // mismatched innerHTML as the server sent it) and saves building it at all.
  const [html] = useState(() => ({ __html: hydrated || typeof window === 'undefined' ? mapMarkup(part) : '' }));
  useBrowserLayoutEffect(() => {
    const layer = ref.current!;
    if (!layer.firstChild) layer.innerHTML = mapMarkup(part);
    apply(layer);
  });
  return <g ref={ref} className={className} onClick={onClick} dangerouslySetInnerHTML={html} suppressHydrationWarning />;
}

/** The layer's elements by the id in one of their data attributes, looked up once per layer. */
const indexes = new WeakMap<Element, Record<string, Map<string, SVGElement>>>();
function elements(layer: Element, attribute: 'poi' | 'lot' | 'label') {
  let index = indexes.get(layer);
  if (!index) indexes.set(layer, (index = {}));
  return (index[attribute] ??= new Map(
    [...layer.querySelectorAll<SVGElement>(`[data-${attribute}]`)].map((element) => [element.dataset[attribute]!, element])
  ));
}

function setColor(element: SVGElement, name: '--c' | '--end', color: string | undefined) {
  if (element.style.getPropertyValue(name) === (color ?? '')) return;
  if (color) element.style.setProperty(name, color);
  else element.style.removeProperty(name);
}

export type NamesView = { x: number; y: number; zoom: number; width: number; height: number };
/** Every name in a layer with its place on the map, and whether it is drawn: it fits, and is on the screen. */
type Name = { element: SVGElement; id?: string; x: number; y: number; fits: boolean; drawn: boolean; at: string };
/** A layer's names, the view they show, and the one they were last placed for (the layer may have slid since). */
type Names = { names: Name[]; view?: NamesView; placed?: NamesView; reach: number };
const namesOf = new WeakMap<Element, Names>();

function namesIn(layer: Element) {
  let known = namesOf.get(layer);
  if (!known) {
    const names = [...layer.querySelectorAll<SVGElement>('.m')].map((element): Name => {
      const [x, y] = element.dataset.at!.split(' ').map(Number);
      const drawn = element.classList.contains('show');
      return { element, id: element.dataset.label, x, y, fits: drawn || !element.dataset.label, drawn, at: '' };
    });
    namesOf.set(layer, (known = { names, reach: 0 }));
  }
  return known;
}

/** How far a pan slides the names as one before they are placed again, with this much drawn past each edge. */
const SLIDE_PX = 160;

/**
 * Moves the names to `view`. A pan slides the whole layer, which costs the browser next to nothing. A
 * pinch places the names on the screen one by one (a shared CSS variable would restyle every name on
 * campus, every frame). `settle` puts them all exactly where they belong once a gesture is over.
 */
function placeNames(layer: SVGGElement, view: NamesView | undefined, settle = false) {
  const known = namesIn(layer);
  if (!view) return;
  const svg = layer.ownerSVGElement!;
  const { placed } = known;
  const isPan = !!placed && placed.zoom === view.zoom && placed.width === view.width && placed.height === view.height;
  known.view = view;
  if (isPan && !settle && known.reach > NAME_REACH_PX) {
    const [dx, dy] = [view.x - placed.x, view.y - placed.y];
    if (Math.abs(dx) < SLIDE_PX && Math.abs(dy) < SLIDE_PX) {
      svg.style.transform = dx || dy ? `translate(${dx}px, ${dy}px)` : '';
      return;
    }
  }
  const reach = !placed || isPan || settle ? NAME_REACH_PX + SLIDE_PX : NAME_REACH_PX;
  for (const name of known.names) {
    const left = view.x + name.x * view.zoom;
    const top = view.y + name.y * view.zoom;
    const drawn = name.fits && left > -reach && left < view.width + reach && top > -reach && top < view.height + reach;
    const at = drawn ? `translate(${left}px, ${top}px)` : name.at;
    if (at !== name.at) name.element.style.transform = name.at = at;
    if (drawn !== name.drawn) name.element.classList.toggle('show', (name.drawn = drawn));
  }
  svg.style.transform = '';
  known.placed = view;
  known.reach = reach;
}

function showLabels(layer: SVGGElement, shown: ReadonlySet<string>) {
  const known = namesIn(layer);
  for (const name of known.names) if (name.id) name.fits = shown.has(name.id);
  placeNames(layer, known.view, true);
}

function markEnds(layer: Element, kinds: ('poi' | 'lot')[], endColor: MapLayerProps['endColor']) {
  for (const kind of kinds) {
    for (const [id, element] of elements(layer, kind)) {
      const color = endColor(id);
      element.classList.toggle('end', !!color);
      setColor(element, '--end', color);
    }
  }
}

function paintLots(layer: Element, { getLotColor, isLotRestricted, endColor }: MapLayerProps) {
  const lots = elements(layer, 'lot');
  for (const lot of CAMPUS_LOTS) {
    const element = lots.get(lot.id);
    if (!element) continue;
    const color = getLotColor?.(lot) ?? endColor(lot.id);
    setColor(element, '--c', color);
    element.classList.toggle('on', !!color);
    element.classList.toggle('no', !!isLotRestricted?.(lot));
  }
}

/** One element per lot or building in each layer, so what was tapped is found by its id. */
function pressed({ pois, onPressPoi, onPressLot }: MapLayerProps, event: MouseEvent) {
  const { poi: poiId, lot: lotId } = (event.target as Element).closest<SVGElement>('[data-poi], [data-lot]')?.dataset ?? {};
  const poi = poiId && pois.find(({ id }) => id === poiId);
  const lot = lotId && CAMPUS_LOTS.find(({ id }) => id === lotId);
  if (poi) onPressPoi?.(poi);
  else if (lot) onPressLot?.(lot);
}

export function MapCanvas({ size, animatedStyle, layers, children, badges }: MapCanvasProps) {
  const { muted, endColor, shownLabels, onPressPoi, onPressLot } = layers;
  const className = layerClass(muted, onPressPoi ?? onPressLot);
  const onClick = (event: MouseEvent) => pressed(layers, event);
  const viewBox = `0 0 ${CAMPUS_VIEWBOX.width} ${CAMPUS_VIEWBOX.height}`;
  // An <svg> may shrink in a flex box: a wide window squeezed its height, drawing the campus smaller than
  // the gesture math assumes (pins landed toward the middle).
  const drawing = { width: size.width, height: size.height, viewBox, style: { flexShrink: 0 } };
  const over = (content: MapCanvasProps['children']) => (
    <Animated.View pointerEvents="none" style={[styles.surface, animatedStyle]}>
      <svg {...drawing}>{content}</svg>
    </Animated.View>
  );
  return (
    <>
      <Animated.View style={[styles.surface, animatedStyle]}>
        <svg {...drawing} className="campus">
          <rect className="land" onClick={layers.onPressLand} width={CAMPUS_VIEWBOX.width} height={CAMPUS_VIEWBOX.height} />
          <StaticLayer
            part="shapes"
            className={className}
            onClick={onClick}
            apply={(layer) => {
              markEnds(layer, ['poi', 'lot'], endColor);
              paintLots(layer, layers);
            }}
          />
        </svg>
      </Animated.View>
      <svg className="campus names">
        <StaticLayer
          part="lower"
          className={className}
          onClick={onClick}
          apply={(layer) => {
            showLabels(layer, shownLabels);
            markEnds(layer, ['lot'], endColor);
            paintLots(layer, layers);
          }}
        />
      </svg>
      {children ? over(children) : null}
      <svg className="campus names">
        <StaticLayer
          part="upper"
          className={className}
          onClick={onClick}
          apply={(layer) => {
            showLabels(layer, shownLabels);
            markEnds(layer, ['poi'], endColor);
          }}
        />
      </svg>
      {badges ? over(badges) : null}
    </>
  );
}

/** Puts the names where a pan and zoom has them: the map's middle in the frame's pixels, and pixels per map unit. */
export function moveNames(frame: HTMLElement, view: NamesView, settle = false) {
  for (const layer of frame.querySelectorAll<SVGGElement>('.names > g')) placeNames(layer, view, settle);
}
/** The zoom the outlines keep their width at. */
export function settleOutlines(frame: Element, zoom: number) {
  frame.querySelector<SVGElement>('svg.campus:not(.names)')?.style.setProperty('--u', String(zoom));
}

const styles = StyleSheet.create({
  surface: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});

const layerClass = (muted: boolean, tappable: unknown) => `${muted ? 'muted' : ''}${tappable ? ' tappable' : ''}`;
