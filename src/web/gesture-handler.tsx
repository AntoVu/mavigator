/**
 * The part of react-native-gesture-handler this app uses, for the website (see reanimated.tsx: Metro
 * serves this on web only). Pan, pinch, long press and tap over the browser's own pointer events, with
 * the library's rules for when each starts, so a drag, a tap and a pinch are told apart as before.
 */
import { useEffect, useRef, type ReactNode } from 'react';
import { View, type ViewProps } from 'react-native';

type Point = { x: number; y: number };
type PanEvent = Point & { translationX: number; translationY: number; velocityX: number; velocityY: number };
type PinchEvent = { focalX: number; focalY: number; scale: number; numberOfPointers: number };
type Range = number | [number, number];

type Kind = 'pan' | 'pinch' | 'longPress' | 'tap';
type Handlers<E> = { begin?: (event: E) => void; start?: (event: E) => void; update?: (event: E) => void; end?: (event: E, success: boolean) => void; finalize?: () => void };

class GestureConfig<E> {
  on: Handlers<E> = {};
  isEnabled = true;
  distance = Infinity;
  pointers = Infinity;
  duration = 500;
  activeY?: Range;
  failX?: Range;
  constructor(readonly kind: Kind) {}
  enabled = (value: boolean) => this.with(() => (this.isEnabled = value));
  minDistance = (value: number) => this.with(() => (this.distance = value));
  maxDistance = this.minDistance;
  maxPointers = (value: number) => this.with(() => (this.pointers = value));
  minDuration = (value: number) => this.with(() => (this.duration = value));
  activeOffsetY = (value: Range) => this.with(() => (this.activeY = value));
  failOffsetX = (value: Range) => this.with(() => (this.failX = value));
  onBegin = (fn: (event: E) => void) => this.with(() => (this.on.begin = fn));
  onStart = (fn: (event: E) => void) => this.with(() => (this.on.start = fn));
  onUpdate = (fn: (event: E) => void) => this.with(() => (this.on.update = fn));
  onEnd = (fn: (event: E, success: boolean) => void) => this.with(() => (this.on.end = fn));
  onFinalize = (fn: () => void) => this.with(() => (this.on.finalize = fn));
  private with(change: () => void) {
    change();
    return this;
  }
}
type AnyGesture = GestureConfig<never>;

export const Gesture = {
  Pan: () => new GestureConfig<PanEvent>('pan'),
  Pinch: () => new GestureConfig<PinchEvent>('pinch'),
  LongPress: () => new GestureConfig<Point>('longPress'),
  Tap: () => new GestureConfig<Point>('tap'),
  Simultaneous: (...gestures: unknown[]) => ({ gestures }),
};

/** Past either end of a range; a single number is only that end. */
function past(value: number, range: Range | undefined): boolean {
  if (range === undefined) return false;
  if (typeof range === 'number') return range < 0 ? value < range : value > range;
  return value < range[0] || value > range[1];
}

/** How far two fingers must spread or close before it is a pinch. */
const PINCH_SLOP = 8;
/** A finger that moved this far, or stayed this long, wasn't tapping. */
const TAP_DISTANCE = 12;
const TAP_MS = 500;
/** Speed is measured over the last moves this recent, so a finger that stopped first has none. */
const VELOCITY_MS = 100;

/** One gesture's progress from the first finger down to the last one up. */
type Recognizer = {
  state: 'idle' | 'began' | 'active' | 'failed';
  start: Point;
  span: number;
  timer?: ReturnType<typeof setTimeout>;
};

function listen(host: HTMLElement, gestures: () => AnyGesture[]) {
  const pointers = new Map<number, Point>();
  const recognizers: Recognizer[] = [];
  let trail: (Point & { time: number })[] = [];
  let downAt = 0;
  // The element the gestures are on: the wrapper itself has no box (display: contents).
  const origin = () => (host.firstElementChild ?? host).getBoundingClientRect();
  const center = (): Point => {
    const all = [...pointers.values()];
    return { x: all.reduce((sum, p) => sum + p.x, 0) / all.length, y: all.reduce((sum, p) => sum + p.y, 0) / all.length };
  };
  const span = () => {
    const [a, b] = [...pointers.values()];
    return b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  const velocity = (): Point => {
    const now = performance.now();
    const recent = trail.filter((p) => now - p.time <= VELOCITY_MS);
    const [first, last] = [recent[0], recent[recent.length - 1]];
    const seconds = first && last ? (last.time - first.time) / 1000 : 0;
    return seconds > 0 ? { x: (last.x - first.x) / seconds, y: (last.y - first.y) / seconds } : { x: 0, y: 0 };
  };
  let last: Point = { x: 0, y: 0 };
  let lastPinch: PinchEvent = { focalX: 0, focalY: 0, scale: 1, numberOfPointers: 2 };

  const eventFor = (gesture: AnyGesture, r: Recognizer): never => {
    const box = origin();
    const at = { x: last.x - box.left, y: last.y - box.top };
    if (gesture.kind === 'pinch') {
      if (pointers.size >= 2) lastPinch = { focalX: at.x, focalY: at.y, scale: r.span ? span() / r.span : 1, numberOfPointers: pointers.size };
      return { ...lastPinch, numberOfPointers: pointers.size } as never;
    }
    const v = velocity();
    return { ...at, translationX: last.x - r.start.x, translationY: last.y - r.start.y, velocityX: v.x, velocityY: v.y } as never;
  };
  const finish = (gesture: AnyGesture, r: Recognizer, success: boolean) => {
    clearTimeout(r.timer);
    const was = r.state;
    if (was === 'idle' || was === 'failed') return;
    r.state = 'failed';
    if (was === 'active') gesture.on.end?.(eventFor(gesture, r), success);
    gesture.on.finalize?.();
  };
  const activate = (gesture: AnyGesture, r: Recognizer) => {
    r.state = 'active';
    // Measured from where it became a gesture, so the drawing doesn't jump by the slop.
    r.start = last;
    r.span = span();
    gesture.on.start?.(eventFor(gesture, r));
  };
  const each = (work: (gesture: AnyGesture, r: Recognizer) => void) =>
    gestures().forEach((gesture, i) => work(gesture, (recognizers[i] ??= { state: 'idle', start: last, span: 0 })));

  const onDown = (event: PointerEvent) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (pointers.size === 0) {
      trail = [];
      downAt = performance.now();
      recognizers.length = 0;
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    }
    // Fingers already down keep the pan's own last position until it has ended.
    const joining = pointers.size > 0;
    if (joining) each((gesture, r) => pointers.size + 1 > gesture.pointers && finish(gesture, r, false));
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    last = center();
    trail = [{ ...last, time: performance.now() }];
    each((gesture, r) => {
      if (!gesture.isEnabled) return;
      if (joining && (gesture.kind === 'longPress' || gesture.kind === 'tap')) return finish(gesture, r, false);
      if (r.state !== 'idle' || (gesture.kind === 'pinch' && pointers.size < 2) || pointers.size > gesture.pointers) return;
      r.state = 'began';
      r.start = last;
      r.span = span();
      gesture.on.begin?.(eventFor(gesture, r));
      if (gesture.kind === 'longPress') r.timer = setTimeout(() => r.state === 'began' && activate(gesture, r), gesture.duration);
    });
  };

  const onMove = (event: PointerEvent) => {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    last = center();
    trail.push({ ...last, time: performance.now() });
    if (trail.length > 40) trail.shift();
    each((gesture, r) => {
      const dx = last.x - r.start.x;
      const dy = last.y - r.start.y;
      const moved = Math.hypot(dx, dy);
      if (r.state === 'began') {
        if (gesture.kind === 'longPress' ? moved > gesture.distance : gesture.kind === 'tap' && moved > TAP_DISTANCE) return finish(gesture, r, false);
        if (gesture.kind === 'pan') {
          if (past(dx, gesture.failX)) return finish(gesture, r, false);
          if (past(dy, gesture.activeY) || moved >= gesture.distance) activate(gesture, r);
        }
        if (gesture.kind === 'pinch' && (Math.abs(span() - r.span) >= PINCH_SLOP || moved >= PINCH_SLOP)) activate(gesture, r);
      }
      if (r.state === 'active') gesture.on.update?.(eventFor(gesture, r));
    });
  };

  const onUp = (event: PointerEvent) => {
    if (!pointers.has(event.pointerId)) return;
    const success = event.type === 'pointerup';
    each((gesture, r) => {
      if (gesture.kind === 'tap' && r.state === 'began' && success && performance.now() - downAt <= TAP_MS) r.state = 'active';
      if (gesture.kind !== 'pinch' || pointers.size <= 2) finish(gesture, r, success);
    });
    pointers.delete(event.pointerId);
    if (pointers.size > 0) {
      last = center();
      trail = [];
      return;
    }
    stop();
  };
  const stop = () => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
  };

  host.addEventListener('pointerdown', onDown);
  return () => {
    host.removeEventListener('pointerdown', onDown);
    recognizers.forEach((r) => clearTimeout(r.timer));
    stop();
  };
}

export function GestureDetector({ gesture, children }: { gesture: AnyGesture | { gestures: AnyGesture[] }; children: ReactNode }) {
  const host = useRef<HTMLDivElement>(null);
  const latest = useRef<AnyGesture[]>([]);
  // Each render makes new gesture objects; the one set of listeners always uses the newest.
  useEffect(() => {
    latest.current = 'gestures' in gesture ? gesture.gestures : [gesture];
    const target = host.current?.firstElementChild as HTMLElement | null;
    if (!target) return;
    // The browser's own scrolling, zooming and text selection would take the finger away mid-gesture.
    const on = latest.current.some((g) => g.isEnabled) ? 'none' : '';
    target.style.touchAction = on;
    target.style.userSelect = on;
    target.style.setProperty('-webkit-user-select', on);
  });
  useEffect(() => listen(host.current!, () => latest.current), []);
  return (
    <div ref={host} style={{ display: 'contents' }}>
      {children}
    </div>
  );
}

export function GestureHandlerRootView({ style, ...rest }: ViewProps) {
  return <View style={style ?? { flex: 1 }} {...rest} />;
}
