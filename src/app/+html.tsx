import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

import { boot, bootConfig } from '@/components/map/map-boot';
import { mapStyle } from '@/components/map/map-style';
import { Colors } from '@/constants/theme';

// The page every web route is rendered into (web only; native never uses it). Mavigator ships
// as a mobile website, so this is what makes it behave like an app in a phone browser.
// EXPO_BASE_URL is the GitHub Pages subpath from app.json's experiments.baseUrl.
const base = process.env.EXPO_BASE_URL ?? '';

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        {/* viewport-fit=cover makes env(safe-area-inset-*) work, so SafeAreaView clears the
            notch and home bar. maximum-scale=1 keeps a pinch on the map from zooming the page. */}
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover"
        />
        <meta name="theme-color" media="(prefers-color-scheme: light)" content={Colors.light.backgroundElement} />
        <meta name="theme-color" media="(prefers-color-scheme: dark)" content={Colors.dark.backgroundElement} />
        {/* Add to Home Screen: open full screen, with its own name and icon. */}
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="mobile-web-app-capable" content="yes" />
        {/* Home Screen app: draw under the status bar so the map fills it. iOS reads this only
            when the site is added, so re-add it after changing this. */}
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="Mavigator" />
        <link rel="apple-touch-icon" href={`${base}/apple-touch-icon.png`} />
        <link rel="manifest" href={`${base}/manifest.webmanifest`} />
        {/* Inter (OFL, public/fonts/Inter-OFL.txt): one variable file for every weight, preloaded so
            the pre-rendered page paints in it rather than swapping fonts once the app loads. */}
        <link rel="preload" href={`${base}/fonts/inter-latin-var.woff2`} as="font" type="font/woff2" crossOrigin="" />
        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: pageStyle + mapStyle + splashStyle }} />
        {/* The Settings theme, before the first frame, so the splash isn't the wrong color. */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        {/* First in the page, so it shows from the first bytes, before the pre-rendered app below. */}
        <div id="splash" aria-hidden="true" dangerouslySetInnerHTML={{ __html: splashMarkup }} />
        <script dangerouslySetInnerHTML={{ __html: splashScript }} />
        {children}
        {/* After the map in the page, so it is there to line up. */}
        <script dangerouslySetInnerHTML={{ __html: bootScript }} />
      </body>
    </html>
  );
}

// overscroll-behavior: no pull-to-refresh or rubber-banding while panning the map.
// Height: in the Home Screen app (black-translucent status bar) iOS makes ScrollViewStyleReset's
// `height: 100%` come up short of the screen, leaving a strip under the tab bar. 100dvh is the
// real visible height there, and the same as 100% in a normal browser tab. Except at launch: there
// iOS starts the page a status bar short (~59 pt more gap under the tab bar) until something makes it
// re-measure (opening a sheet did), so themeScript sets --app-height from the screen instead.
// The background is the tab bar's color (backgroundElement), so anything showing past the app,
// like the home-indicator area, reads as part of the tab bar. _layout.tsx keeps it in step with
// the Settings theme after load; these media-query values cover the first paint.
// Focus rings: a focused text field gets an inset ring in the primary color instead of the browser's outline;
// buttons keep theirs for keyboard users only (:focus-visible), not after a tap or click.
// body::before: a dark fade behind the status bar so its white clock stays readable on light
// screens. Its height is the top safe-area inset, so it only appears in the Home Screen app.
const pageStyle = `
/* Fonts.web in constants/theme.ts. Here rather than in a stylesheet of its own, which held up the first paint
   for a trip to the server. */
:root {
  --font-display:
    Inter, ui-sans-serif, system-ui, sans-serif, Apple Color Emoji, Segoe UI Emoji,
    Segoe UI Symbol, Noto Color Emoji;
  --font-mono:
    ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, Liberation Mono, Courier New, monospace;
  --font-rounded: 'SF Pro Rounded', 'Hiragino Maru Gothic ProN', Meiryo, 'MS PGothic', sans-serif;
  --font-serif: Georgia, 'Times New Roman', serif;
}
@font-face {
  font-family: 'Inter';
  font-style: normal;
  font-weight: 100 900;
  font-display: swap;
  src: url(${base}/fonts/inter-latin-var.woff2) format('woff2');
}
/* Greek letters (the Greek houses' labels), fetched only when a page uses them. */
@font-face {
  font-family: 'Inter';
  font-style: normal;
  font-weight: 100 900;
  font-display: swap;
  src: url(${base}/fonts/inter-greek-var.woff2) format('woff2');
  unicode-range: U+0370-0377, U+037A-037F, U+0384-038A, U+038C, U+038E-03A1, U+03A3-03FF;
}
/* Map labels: SVG text has no font of its own (browsers fell back to a serif). paint-order puts a
   label's halo (map-style.ts) under its letters. */
svg text { font-family: var(--font-display); paint-order: stroke; }
html, body {
  overscroll-behavior: none;
  -webkit-tap-highlight-color: transparent;
  background-color: ${Colors.light.backgroundElement};
}
/* react-native-web gives text fields the system font; they take the app's (ThemedText has it). */
input, textarea { font-family: var(--font-display) !important; }
input:focus, textarea:focus { outline: none; box-shadow: inset 0 0 0 2px var(--focus); }
/* A field inside a pill (search): the pill gets the ring, not the box inside it. */
[data-field] input:focus { box-shadow: none; }
[data-field]:focus-within { outline: 2px solid var(--focus); outline-offset: -2px; }
:root { --focus: ${Colors.light.primary}; }
:root[data-theme='dark'] { --focus: ${Colors.dark.primary}; }
@media (prefers-color-scheme: dark) { :root:not([data-theme]) { --focus: ${Colors.dark.primary}; } }
[tabindex]:focus:not(:focus-visible), [tabindex='-1']:focus { outline: none; }
/* For keyboards: one ring everywhere, in the app's color, drawn inside so a card's rounded edge can't cut it off. */
[tabindex]:not([tabindex='-1']):focus-visible, a:focus-visible { outline: 2px solid var(--focus); outline-offset: -2px; }
/* Buttons and rows aren't text: a long press or a double-click shouldn't select their words. */
button, [role='button'], [role='tab'], [role='radio'], [role='switch'], [role='checkbox'] { user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
body { text-wrap: pretty; -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; }
/* A mouse gets a thin scrollbar in the app's grays, not the system's wide one over a panel. */
@media (hover: hover) and (pointer: fine) { * { scrollbar-width: thin; scrollbar-color: rgba(128, 134, 145, 0.45) transparent; } }
/* A switch's knob or a segment's thumb moving to its new place (ripple.ts, EASE_CHANGE). */
[data-ease] { transition: transform 0.2s cubic-bezier(0.2, 0.9, 0.25, 1), background-color 0.15s ease-out; }
@supports (height: 100dvh) {
  html, body, #root { height: var(--app-height, 100dvh); }
}
body::before {
  content: '';
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  height: env(safe-area-inset-top);
  background: linear-gradient(rgba(0, 0, 0, 0.35), rgba(0, 0, 0, 0));
  pointer-events: none;
  z-index: 10000;
}
@media (prefers-color-scheme: dark) {
  html, body { background-color: ${Colors.dark.backgroundElement}; }
}
/* The page is built in the light theme. In the dark one its map is right from the start (map-style.ts), but
   the chips and bars over it wait for the app (_layout.tsx takes data-waiting off) rather than flash white. */
:root[data-waiting] #root { visibility: hidden; }
:root[data-waiting] [data-campus='frame'] { visibility: visible; }
/* Press feedback for action buttons (marked data-ripple, components/ui/ripple.ts): pressed, the
   button sinks a little and darkens all at once; released, it springs back and the shade fades. The
   press is instant so even a quick tap shows it; the release carries the motion. */
:root { --press: rgba(0, 0, 0, 0.12); --hover: rgba(0, 0, 0, 0.045); }
:root[data-theme='dark'] { --press: rgba(255, 255, 255, 0.14); --hover: rgba(255, 255, 255, 0.06); }
@media (prefers-color-scheme: dark) {
  :root:not([data-theme]) { --press: rgba(255, 255, 255, 0.14); --hover: rgba(255, 255, 255, 0.06); }
}
[data-ripple] { transition: transform 0.28s cubic-bezier(0.34, 1.56, 0.64, 1); }
/* One overlay for hover and press, above the button's own children, so it shows even where an inner
   view draws the background (Settings rows, cards). Rounded like the button (put borderRadius on the
   Pressable itself). */
[data-ripple]::after, [data-hover='fill']::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: var(--press);
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.22s ease-out;
}
/* Hover, mouse and trackpad only (ripple.ts says which kind each pressable is). */
@media (hover: hover) and (pointer: fine) {
  [data-hover='fill']:not([aria-disabled='true']):hover::after { background: var(--hover); opacity: 1; transition-duration: 0.12s; }
  [data-hover='text']:not([aria-disabled='true']):hover * { text-decoration: underline; }
  [data-hover='grab']:hover [data-grab-handle] { opacity: 0.75 !important; }
}
[data-ripple]:not([aria-disabled='true']):active { transform: scale(0.97); transition: none; }
[data-ripple]:not([aria-disabled='true']):active::after { background: var(--press); opacity: 1; transition: none; }
@media (prefers-reduced-motion: reduce) {
  [data-ripple], [data-ripple]:active { transform: none; transition: none; }
  [data-ease] { transition: none; }
}`;

/*
 * The loading screen. Plain HTML and CSS here, not React: the app's code is what takes the time to
 * download, so anything drawn by it would only appear once the wait is over. The browser draws this
 * at once and runs it on the graphics thread (only transform and opacity animate), so it stays
 * smooth while the app's code downloads and starts.
 *
 * The pin fills the screen, shrinks and slides left, then "Mavigator" slides out from behind it.
 * _layout.tsx calls window.__hideSplash() as soon as the app is up, finished or not: nobody waits for a
 * logo. Pages with a map never show it at all (bootScript). Still loading after the logo, a spinner shows
 * under it. Reduce Motion skips the movement. Light: white with black text; dark: the map's dark gray with white text.
 */
const SPLASH_DARK = Colors.dark.backgroundElement;
// The pin from assets/images/icon-transparent.svg, its viewBox cut to the pin (40 x 64 px here).
const splashMarkup = `
<div class="splash-mark">
  <div class="splash-clip"><span class="splash-word">Mavigator</span></div>
  <svg class="splash-pin" viewBox="226 58 572 908" width="40" height="64"><path d="M 512 962.0 C 413.6 708.9 230.75 540.1 230.75 343.2 A 281.25 281.25 0 1 1 793.25 343.2 C 793.25 540.1 610.4 708.9 512 962.0 Z" fill="#0064B1"/><circle cx="512" cy="343.2" r="174.4" fill="#FFFFFF"/><polygon points="512.0,213.9 543.6,311.0 645.7,311.0 563.1,371.1 594.7,468.3 512.0,408.2 429.3,468.3 460.9,371.1 378.3,311.0 480.4,311.0" fill="#F58025"/></svg>
</div>
<div class="splash-spinner"></div>`;

const splashStyle = `
#splash {
  position: fixed; inset: 0; z-index: 10001;
  background: #ffffff; color: #000000;
  transition: opacity 0.3s ease;
}
@media (prefers-color-scheme: dark) { #splash { background: ${SPLASH_DARK}; color: #ffffff; } }
html[data-theme='light'] #splash { background: #ffffff; color: #000000; }
html[data-theme='dark'] #splash { background: ${SPLASH_DARK}; color: #ffffff; }
#splash.splash-out { opacity: 0; pointer-events: none; }
.splash-mark {
  position: absolute; left: 50%; top: 50%; width: 0; height: 0;
  will-change: transform;
  animation: splash-mark 0.7s cubic-bezier(0.65, 0, 0.35, 1) 0.25s both;
}
.splash-pin { position: absolute; left: -20px; top: -32px; z-index: 1; }
/* Starts at the pin's middle, so the word comes out from under it. */
.splash-clip { position: absolute; left: 0; top: -30px; height: 60px; width: var(--splash-word, 260px); overflow: hidden; }
.splash-word {
  display: inline-block; padding-left: 30px;
  font: 800 44px/60px Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  letter-spacing: -0.5px; white-space: nowrap;
  will-change: transform;
  animation: splash-word 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) 0.85s both;
}
.splash-spinner {
  position: absolute; left: 50%; top: calc(50% + 64px);
  width: 26px; height: 26px; margin-left: -13px;
  border: 3px solid currentColor; border-right-color: transparent; border-radius: 50%;
  opacity: 0;
  animation: splash-fade 0.3s ease 1.8s forwards, splash-spin 0.8s linear infinite;
}
@keyframes splash-mark {
  from { transform: translateX(0) scale(4); }
  to { transform: translateX(calc(var(--splash-shift, 120px) * -1)) scale(1); }
}
@keyframes splash-word { from { transform: translateX(-100%); } to { transform: translateX(0); } }
@keyframes splash-fade { to { opacity: 0.45; } }
@keyframes splash-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) {
  .splash-mark, .splash-word { animation: none; }
  .splash-mark { transform: translateX(calc(var(--splash-shift, 120px) * -1)); }
}`;

// Saved by persist() as JSON ('"dark"'); "system" leaves it to the media query.
const themeScript = `document.addEventListener('touchstart', function () {}, { passive: true });
try {
  var theme = JSON.parse(localStorage.getItem('themePreference') || 'null');
  if (theme === 'dark' || theme === 'light') document.documentElement.setAttribute('data-theme', theme);
  if (theme === 'dark' || (theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches)) document.documentElement.setAttribute('data-waiting', '');
} catch (e) {}
// iPhone Home Screen app: it always fills the screen, so size the app from the screen rather than the
// viewport iOS reports at launch (a status bar short). Only when the window is the screen's full width
// (not an iPad split view); elsewhere 100dvh stays.
if (navigator.standalone) {
  var fitScreen = function () {
    var landscape = window.innerWidth > window.innerHeight;
    var short = Math.min(screen.width, screen.height);
    var long = Math.max(screen.width, screen.height);
    var style = document.documentElement.style;
    if (window.innerWidth === (landscape ? long : short)) style.setProperty('--app-height', (landscape ? short : long) + 'px');
    else style.removeProperty('--app-height');
  };
  fitScreen();
  window.addEventListener('resize', fitScreen);
}`;

/*
 * Shows the pre-rendered map (map-boot.ts) at once instead of the loading screen. Not on a wide window,
 * whose layout only the app knows. A tap made before the app is listening is kept and repeated once it is
 * (window.__ready, called by _layout.tsx), so the first tap always counts.
 */
const bootScript = `(function () {
  var shown = false;
  try { shown = innerWidth < 900 && (${boot.toString()})(${JSON.stringify(bootConfig())}); } catch (e) {}
  if (shown) window.__hideSplash(true);
  else window.__centerSplash();
  var early = null;
  var keep = function (event) { early = { x: event.clientX, y: event.clientY, at: Date.now() }; };
  if (shown) document.addEventListener('click', keep, true);
  window.__ready = function () {
    window.__ready = function () {};
    document.removeEventListener('click', keep, true);
    if (!early || Date.now() - early.at > 4000) return;
    var target = document.elementFromPoint(early.x, early.y);
    if (target) target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, clientX: early.x, clientY: early.y }));
  };
})();`;

// Measures the word so the finished logo is centered, and defines the hide _layout.tsx calls.
const splashScript = `(function () {
  var splash = document.getElementById('splash');
  if (!splash) return;
  // Only when the logo will be seen: measuring lays out the whole page.
  window.__centerSplash = function () {
    var word = splash.querySelector('.splash-word').offsetWidth;
    splash.style.setProperty('--splash-word', word + 'px');
    splash.style.setProperty('--splash-shift', (word - 20) / 2 + 'px');
  };
  window.__hideSplash = function (now) {
    window.__hideSplash = function () {};
    if (now) return splash.remove();
    splash.classList.add('splash-out');
    setTimeout(function () { splash.remove(); }, 350);
  };
})();`;
