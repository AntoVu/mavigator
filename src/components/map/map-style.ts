import { POI_CATEGORY_COLORS } from '@/components/map/poi-marker';
import { ROUTE_COLORS } from '@/constants/routing';
import { Colors } from '@/constants/theme';

/**
 * How the website's campus map (map-markup.ts) looks, in +html.tsx's page styles so it is there for the
 * first paint. map-layers.web.tsx sets --u, the screen pixels per map unit when the zoom last settled, so
 * outlines keep one width on screen; it also places the names, whose sizes here are screen pixels.
 */
const scheme = (name: 'light' | 'dark') => {
  const theme = Colors[name];
  const categories = Object.entries(POI_CATEGORY_COLORS[name]).map(([category, color]) => `--${category}: ${color};`).join(' ');
  return `--land: ${theme.backgroundElement}; --road: ${theme.surface}; --page: ${theme.background}; --ink: ${theme.text}; --faded: ${theme.textSecondary}; ${categories}`;
};

const pixels = (width: string) => `calc(${width}px / var(--u, 1))`;

export const mapStyle = `
:root { ${scheme('light')} }
:root[data-theme='dark'] { ${scheme('dark')} }
@media (prefers-color-scheme: dark) { :root:not([data-theme]) { ${scheme('dark')} } }
.campus .land { fill: var(--land); }
.campus .roads { fill: none; stroke: var(--road); stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; }
.campus path { stroke-linejoin: round; }
.campus path.lot { fill: var(--c, var(--faded)); fill-opacity: 0.18; stroke: var(--c, var(--faded)); stroke-opacity: 0.5; stroke-width: ${pixels('1')}; }
.campus path.lot.on { fill-opacity: 0.5; stroke-opacity: 1; }
.campus path.lot.no { fill-opacity: 0.15; stroke-width: ${pixels('1.5')}; stroke-dasharray: ${pixels('4')} ${pixels('3')}; }
.campus path.lot.end { fill-opacity: 0.5; stroke: var(--end); stroke-opacity: 1; stroke-width: ${pixels('3')}; stroke-dasharray: none; }
${Object.keys(POI_CATEGORY_COLORS.light).map((category) => `.campus .${category} { --own: var(--${category}); }`).join('\n')}
.campus .poi { fill: var(--own); fill-opacity: 0.22; stroke: var(--own); stroke-width: ${pixels('1.5')}; }
.campus .muted .poi { --own: var(--faded); fill-opacity: 0.18; stroke-opacity: 0.6; stroke-width: ${pixels('1')}; }
.campus .poi.end { fill: var(--end); fill-opacity: 0.45; stroke: var(--end); stroke-opacity: 1; stroke-width: ${pixels('3')}; }
.campus .closed { fill: ${ROUTE_COLORS.closed}; fill-opacity: 0.16; stroke: ${ROUTE_COLORS.closed}; stroke-width: ${pixels('1.5')}; stroke-dasharray: ${pixels('5')} ${pixels('4')}; pointer-events: none; }
.campus.names { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; will-change: transform; }
.campus .m { text-anchor: middle; }
.campus .m:not(.show) { display: none; }
.campus .m > text { font-size: 11px; font-weight: 500; fill: var(--faded); stroke: var(--land); stroke-width: 3px; stroke-opacity: 0.9; stroke-linejoin: round; }
.campus .m.on > text { font-weight: 600; fill: var(--ink); }
.campus .street > text { font-size: 10px; }
.campus .dot > circle { fill: var(--c, var(--faded)); fill-opacity: 0.5; stroke: var(--page); stroke-width: 1px; }
.campus .dot.on > circle { fill-opacity: 0.9; }
.campus .dot.end > circle { stroke: var(--end); stroke-width: 2px; }
.campus .name > text { font-size: 11.5px; font-weight: 600; fill: var(--ink); }
.campus .name.code > text { font-size: 13px; font-weight: 700; }
.campus .name > circle { fill: var(--own); }
.campus .muted .name:not(.end) > text, .campus .muted .name:not(.end) > circle { fill: var(--faded); }
.campus .tappable [data-poi], .campus .tappable [data-lot] { cursor: pointer; }
.campus.names .tappable [data-label] { pointer-events: auto; }
`;
