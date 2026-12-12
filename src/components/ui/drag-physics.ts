import { useSharedValue } from 'react-native-reanimated';

/**
 * The feel of a dragged sheet or drawer, after Apple's "Designing Fluid Interfaces" (WWDC 2018).
 * Worklets: the gesture callbacks run them on the UI thread.
 */

/** How much further a flick carries past the release point, in px (velocity in px/s), like scroll deceleration. */
export function projectedDistance(velocity: number, decelerationRate = 0.998): number {
  'worklet';
  return ((velocity / 1000) * decelerationRate) / (1 - decelerationRate);
}

/** A drag past the edge, resisted more the further it goes, so it never stops dead. */
export function rubberband(overshoot: number, dimension: number, constant = 0.55): number {
  'worklet';
  return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
}

/** Whether a downward drag closes: where the flick would come to rest, not where the finger let go. */
export function flickCloses(translation: number, velocity: number, distance: number): boolean {
  'worklet';
  return translation + projectedDistance(velocity) > distance;
}

/** The finger's speed at release, or 0 if it had stopped moving before letting go. */
export function releaseVelocity(velocity: number, msSinceLastMove: number): number {
  'worklet';
  return msSinceLastMove > 80 ? 0 : velocity;
}

/** The clock, for gesture callbacks (they run as worklets). */
export function now(): number {
  'worklet';
  return Date.now();
}

/** Speed after one more move of `dy` px in `dt` ms, smoothed with the speed before it (px/s). */
export function nextVelocity(previous: number, dy: number, dt: number): number {
  'worklet';
  if (dt <= 0) return previous;
  if (dt > 100) return (dy / dt) * 1000;
  return 0.7 * ((dy / dt) * 1000) + 0.3 * previous;
}

/**
 * The drag's own speed along y. react-native-gesture-handler's velocityY is unreliable on the web
 * (0 for a real flick, and a stale speed after the finger stops), so measure it from the moves.
 */
export function useDragVelocity() {
  const last = useSharedValue({ y: 0, t: 0, v: 0 });
  const start = () => {
    'worklet';
    last.set({ y: 0, t: now(), v: 0 });
  };
  const sample = (y: number) => {
    'worklet';
    const p = last.get();
    const t = now();
    last.set({ y, t, v: nextVelocity(p.v, y - p.y, t - p.t) });
  };
  const release = () => {
    'worklet';
    const p = last.get();
    return releaseVelocity(p.v, now() - p.t);
  };
  return { start, sample, release };
}

/** Springing back after a drag: a little bounce, since a throw put it in motion (Apple's sheets use 0.8). */
export const SNAP_BACK_SPRING = { dampingRatio: 0.8, duration: 350 } as const;
/** Panels opening (the map drawer's height, legend and search info): a touch of give, barely any bounce. */
export const PANEL_SPRING = { damping: 26, stiffness: 240 } as const;
/** Leaving the screen: no bounce, or it would peek back up. */
export const DISMISS_SPRING = { dampingRatio: 1, duration: 300 } as const;
