/**
 * The part of react-native-reanimated this app uses, for the website. metro.config.js serves it in the
 * library's place on web only; phones' native builds and the types still come from the real package.
 *
 * The library is 740 KB of the site's code, nearly all of it for phones: on the web there is no second
 * thread to run on, so a shared value is a plain value with listeners and an animation is a function of
 * time. The spring, decay and timing formulas are the library's own, so everything moves as it did.
 * Add to this file when a screen needs another animation.
 */
import { useEffect, useLayoutEffect, useRef, useState, type ComponentType, type Ref } from 'react';
import { View } from 'react-native';

type Done = (finished: boolean) => void;
/** One running animation: the value `ms` after the last call, and whether that was the end. */
type Run = { step: (ms: number) => { value: number; velocity: number; done: boolean }; onDone?: Done };
type Animation = { animate: (from: number, velocity: number) => Run };
const isAnimation = (value: unknown): value is Animation => typeof value === 'object' && value !== null && 'animate' in value;

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export const useReducedMotion = () => useState(reducedMotion)[0];

// Every running animation, stepped together once a frame.
const running = new Map<SharedValue<unknown>, Run & { velocity: number }>();
let lastFrame = 0;
let frame = 0;
function tick(time: number) {
  // A slow frame (or a tab coming back) moves things on by at most 64 ms, like the library.
  const ms = lastFrame ? Math.min(Math.max(time - lastFrame, 0), 64) : 1000 / 60;
  lastFrame = time;
  for (const [shared, run] of [...running]) {
    if (running.get(shared) !== run) continue;
    const { value, velocity, done } = run.step(ms);
    run.velocity = velocity;
    if (done) running.delete(shared);
    shared.assign(value);
    if (done) run.onDone?.(true);
  }
  frame = running.size > 0 ? requestAnimationFrame(tick) : 0;
  if (!frame) lastFrame = 0;
}

/** Set while an animated style or reaction runs, to learn which values it reads. */
let reading: Set<SharedValue<unknown>> | null = null;

export class SharedValue<T> {
  private listeners = new Set<() => void>();
  constructor(private current: T) {}
  get(): T {
    reading?.add(this as SharedValue<unknown>);
    return this.current;
  }
  set(next: T | Animation) {
    const key = this as SharedValue<unknown>;
    const interrupted = running.get(key);
    running.delete(key);
    if (isAnimation(next)) {
      const run = next.animate(this.current as number, interrupted?.velocity ?? 0);
      if (reducedMotion()) {
        // Straight to the end, as the library does when the device asks for less motion.
        interrupted?.onDone?.(false);
        let last = run.step(0);
        for (let i = 0; i < 2000 && !last.done; i++) last = run.step(64);
        this.assign(last.value as T);
        run.onDone?.(true);
        return;
      }
      running.set(key, { ...run, velocity: 0 });
      frame ||= requestAnimationFrame(tick);
    } else {
      this.assign(next);
    }
    interrupted?.onDone?.(false);
  }
  get value(): T {
    return this.get();
  }
  set value(next: T) {
    this.set(next);
  }
  assign(next: T) {
    if (Object.is(next, this.current)) return;
    this.current = next;
    for (const listener of [...this.listeners]) listener();
  }
  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  }
}

export function useSharedValue<T>(initial: T): SharedValue<T> {
  const [shared] = useState(() => new SharedValue(initial));
  useEffect(() => () => void running.delete(shared as SharedValue<unknown>), [shared]);
  return shared;
}

/** Runs `work` now and again (once per batch of changes, before the next paint) when a value it read changes. */
function watch(work: () => void): () => void {
  let stops: (() => void)[] = [];
  let queued = false;
  let stopped = false;
  const run = () => {
    queued = false;
    if (stopped) return;
    stops.forEach((stop) => stop());
    const read = new Set<SharedValue<unknown>>();
    const outer = reading;
    reading = read;
    try {
      work();
    } finally {
      reading = outer;
    }
    stops = [...read].map((shared) => shared.subscribe(changed));
  };
  const changed = () => {
    if (queued) return;
    queued = true;
    queueMicrotask(run);
  };
  run();
  return () => {
    stopped = true;
    stops.forEach((stop) => stop());
  };
}

export function useAnimatedReaction<T>(prepare: () => T, react: (current: T, previous: T | null) => void) {
  const latest = useRef({ prepare, react });
  useIsomorphicLayoutEffect(() => {
    latest.current = { prepare, react };
  });
  useEffect(() => {
    let previous: T | null = null;
    return watch(() => {
      const current = latest.current.prepare();
      const outer = reading;
      reading = null;
      latest.current.react(current, previous);
      reading = outer;
      previous = current;
    });
  }, []);
}

type StyleValues = Record<string, unknown>;
type AnimatedStyle = { make: { current: () => StyleValues }; animated: true };

export function useAnimatedStyle(make: () => StyleValues): AnimatedStyle {
  const latest = useRef(make);
  const [handle] = useState<AnimatedStyle>(() => ({ make: latest, animated: true }));
  // Before Animated.View's own effect (a child's effects run first, so it re-reads after this one).
  useIsomorphicLayoutEffect(() => {
    latest.current = make;
  });
  return handle;
}

// --- Animations ---

type TimingConfig = { duration?: number; easing?: (t: number) => number };
const inOutQuad = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);

export function withTiming(to: number, { duration = 300, easing = inOutQuad }: TimingConfig = {}, onDone?: Done): never {
  return {
    animate: (from: number) => {
      let elapsed = 0;
      return {
        onDone,
        step: (ms) => {
          elapsed += ms;
          const done = elapsed >= duration;
          return { value: done ? to : from + (to - from) * easing(elapsed / duration), velocity: 0, done };
        },
      };
    },
  } satisfies Animation as never;
}

type SpringConfig = { damping?: number; stiffness?: number; mass?: number; dampingRatio?: number; duration?: number; velocity?: number };

/** A spring this close to its end, and hardly moving, has arrived. */
const REST_PX = 0.25;

/** How stiff a spring must be to look settled after `duration` ms: the library's bisection. */
function stiffnessFor(duration: number, zeta: number, mass: number, x0: number, v0: number) {
  const seconds = (duration * 1.5) / 1000;
  const energy = (x: number, v: number, k: number) => 0.5 * k * x * x + 0.5 * mass * v * v;
  const excess = (k: number) => {
    const omega = Math.sqrt(k / mass) * zeta;
    const decay = Math.exp(-omega * seconds);
    const x = (x0 + (v0 + x0 * omega) * seconds) * decay;
    return energy(x, -omega * x + (v0 + x0 * omega) * decay, k) / energy(x0, v0, k) - 6e-9;
  };
  let [low, high] = [Number.EPSILON, 8e3];
  const direction = excess(high) >= excess(low) ? 1 : -1;
  for (let i = 0; i < 100; i++) {
    const middle = (low + high) / 2;
    if (Math.abs(excess(middle)) <= 6e-12) break;
    if (excess(middle) * direction < 0) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

export function withSpring(to: number, config: SpringConfig = {}, onDone?: Done): never {
  return {
    animate: (from: number, carried: number) => {
      const { mass = 4, damping = 120, dampingRatio = 1, duration = 550 } = config;
      let x = from - to;
      let v = carried + (config.velocity ?? 0);
      // Speed away from the target would make the first frames go backwards.
      if ((to > from && v < 0) || (to < from && v > 0)) v = 0;
      const byDuration = config.duration !== undefined || config.dampingRatio !== undefined;
      const stiffness = byDuration ? (x || v ? stiffnessFor(duration, dampingRatio, mass, x, v) : 1) : (config.stiffness ?? 900);
      const zeta = byDuration ? dampingRatio : damping / (2 * Math.sqrt(stiffness * mass));
      const omega = Math.sqrt(stiffness / mass);
      // Over once nobody could see it move: every spring here is in pixels, and each frame of one costs a layout.
      return {
        onDone,
        step: (ms) => {
          const t = ms / 1000;
          if (zeta < 1) {
            const wave = omega * Math.sqrt(1 - zeta * zeta);
            const envelope = Math.exp(-zeta * omega * t);
            const [sin, cos] = [Math.sin(wave * t), Math.cos(wave * t)];
            const b = (v + zeta * omega * x) / wave;
            const nextX = envelope * (x * cos + b * sin);
            v = envelope * ((b * wave - zeta * omega * x) * cos - (x * wave + zeta * omega * b) * sin);
            x = nextX;
          } else {
            const envelope = Math.exp(-omega * t);
            const b = v + omega * x;
            const nextX = envelope * (x + b * t);
            v = envelope * (v - omega * b * t);
            x = nextX;
          }
          const done = Math.abs(x) < REST_PX && Math.abs(v) < REST_PX * 20;
          return { value: done ? to : to + x, velocity: done ? 0 : v, done };
        },
      };
    },
  } satisfies Animation as never;
}

export function withDecay(config: { velocity?: number; deceleration?: number; clamp?: [number, number] }, onDone?: Done): never {
  return {
    animate: (from: number) => {
      const { velocity: v0 = 0, deceleration = 0.998, clamp } = config;
      let value = from;
      let velocity = v0;
      let elapsed = 0;
      return {
        onDone,
        step: (ms) => {
          elapsed += ms;
          velocity *= Math.exp(-(1 - deceleration) * elapsed * 0.1);
          value += (velocity * ms) / 1000;
          const edge = clamp && (v0 < 0 && value <= clamp[0] ? clamp[0] : v0 > 0 && value >= clamp[1] ? clamp[1] : undefined);
          if (edge !== undefined) return { value: edge, velocity: 0, done: true };
          return { value, velocity, done: Math.abs(velocity) < 1 / 20 };
        },
      };
    },
  } satisfies Animation as never;
}

/** Forever (`times` -1) or a few times over, there and back again when `reverse`. */
export function withRepeat(animation: never, times = 2, reverse = false): never {
  return {
    animate: (from: number, carried: number) => {
      const inner = animation as Animation;
      let run = inner.animate(from, carried);
      const ends = [from];
      let round = 0;
      return {
        step: (ms) => {
          const next = run.step(ms);
          if (!next.done) return next;
          round++;
          if (times > 0 && round >= times) return next;
          if (round === 1) ends.push(next.value);
          const back = reverse && round % 2 === 1;
          run = back ? reversed(inner, ends[0], next.value) : inner.animate(reverse ? next.value : ends[0], 0);
          return { ...next, done: false };
        },
      };
    },
  } satisfies Animation as never;
}
/** The same timing run back from `at` to `start`. */
function reversed(animation: Animation, start: number, at: number): Run {
  const forward = animation.animate(start, 0);
  return {
    step: (ms) => {
      const next = forward.step(ms);
      return { ...next, value: next.done ? start : at + (start - next.value) };
    },
  };
}

// --- Appearing and leaving ---

type Frames = Record<string, string | number>;
class Entrance {
  constructor(
    readonly from: Frames,
    readonly to: Frames,
    readonly timing: { duration: number; delay: number; easing: string }
  ) {}
  private with(change: Partial<Entrance['timing']>) {
    return new Entrance(this.from, this.to, { ...this.timing, ...change });
  }
  duration = (duration: number) => this.with({ duration });
  delay = (delay: number) => this.with({ delay });
  springify = () => this.with({ easing: 'cubic-bezier(0.2, 0.9, 0.25, 1)', duration: 340 });
  damping = () => this;
  stiffness = () => this;
  withInitialValues = ({ transform }: { transform: { scale: number }[] }) =>
    new Entrance({ ...this.from, transform: `scale(${transform[0].scale})` }, this.to, this.timing);
  play(element: Element) {
    if (reducedMotion() || !element.animate) return null;
    return element.animate([this.from, this.to], { ...this.timing, fill: 'backwards' });
  }
}
const plain = { duration: 300, delay: 0, easing: 'ease-in-out' };
export const FadeIn = new Entrance({ opacity: 0 }, { opacity: 1 }, plain);
export const FadeOut = new Entrance({ opacity: 1 }, { opacity: 0 }, plain);
export const ZoomIn = new Entrance({ transform: 'scale(0)' }, { transform: 'scale(1)' }, plain);
export const SlideInDown = new Entrance({ transform: 'translateY(100%)' }, { transform: 'translateY(0)' }, plain);

// --- Animated.View ---

const UNITLESS = new Set(['opacity', 'zIndex', 'flex', 'flexGrow', 'flexShrink']);
function css(key: string, value: unknown): string {
  if (key === 'transform' && Array.isArray(value)) {
    return value
      .map((part: Record<string, number | string>) => {
        const [name, amount] = Object.entries(part)[0];
        return `${name}(${typeof amount === 'number' && name.startsWith('translate') ? `${amount}px` : amount})`;
      })
      .join(' ');
  }
  return typeof value === 'number' && !UNITLESS.has(key) ? `${value}px` : String(value);
}

const isAnimatedStyle = (style: unknown): style is AnimatedStyle => typeof style === 'object' && style !== null && 'animated' in style;
const flat = (style: unknown): unknown[] => (Array.isArray(style) ? style.flatMap(flat) : [style]);

type AnimatedProps = { style?: unknown; entering?: Entrance; exiting?: Entrance; ref?: Ref<unknown> } & Record<string, unknown>;

export function createAnimatedComponent(Component: ComponentType<never>) {
  const Rendered = Component as ComponentType<Record<string, unknown>>;
  function AnimatedComponent({ style, entering, exiting, ref, ...props }: AnimatedProps) {
    const elementRef = useRef<HTMLElement | null>(null);
    const styles = flat(style);
    const animated = styles.filter(isAnimatedStyle);
    // The first values go through React, for the page built ahead of time; from then on they are
    // written straight to the element, so a drag or a glide renders nothing.
    const [first] = useState(() => animated.map(({ make }) => withoutAnimations(make.current())));
    // A value in a style that is itself an animation (a height springing to its next size).
    const inner = useRef(new Map<string, SharedValue<number>>());

    const apply = () => {
      const element = elementRef.current;
      if (!element) return;
      for (const { make } of animated) {
        for (const [key, value] of Object.entries(make.current())) {
          let shared = inner.current.get(key);
          if (isAnimation(value)) {
            if (!shared) {
              shared = new SharedValue(parseFloat(element.style.getPropertyValue(key)) || 0);
              inner.current.set(key, shared);
              const animatedValue = shared;
              animatedValue.subscribe(() => {
                if (elementRef.current) elementRef.current.style.setProperty(key, css(key, animatedValue.get()));
              });
            }
            shared.set(value);
          } else {
            if (shared) shared.set(value as number);
            element.style.setProperty(key, css(key, value));
          }
        }
      }
    };
    const latest = useRef(apply);
    // Every render: the styles close over the render's values.
    useIsomorphicLayoutEffect(() => {
      latest.current = apply;
    });
    const count = animated.length;
    useIsomorphicLayoutEffect(() => {
      if (count > 0) return watch(() => latest.current());
    }, [count]);

    useIsomorphicLayoutEffect(() => {
      const element = elementRef.current;
      if (!element) return;
      entering?.play(element);
      return () => {
        // Leaving: React removes the element at once, so a copy of it fades in its place.
        const parent = element.parentElement;
        if (!exiting || !parent || reducedMotion() || !element.animate) return;
        const ghost = element.cloneNode(true) as HTMLElement;
        ghost.style.pointerEvents = 'none';
        ghost.setAttribute('aria-hidden', 'true');
        parent.insertBefore(ghost, element);
        const leaving = exiting.play(ghost);
        if (leaving) leaving.onfinish = () => ghost.remove();
        else ghost.remove();
      };
      // Only on mount and unmount.
    }, []);

    const setElement = (element: HTMLElement | null) => {
      elementRef.current = element;
      if (typeof ref === 'function') ref(element);
      else if (ref) ref.current = element;
    };
    return <Rendered {...props} ref={setElement} style={[...styles.filter((s) => !isAnimatedStyle(s)), ...first]} />;
  }
  return AnimatedComponent;
}
const withoutAnimations = (style: StyleValues) => Object.fromEntries(Object.entries(style).filter(([, value]) => !isAnimation(value)));

const Animated = { View: createAnimatedComponent(View as never), createAnimatedComponent };
export default Animated;
