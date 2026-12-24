import { distanceMeters } from '@/routing/geo';
import type { Coordinate } from '@/types/map';

/**
 * Turns a phone's raw GPS fixes into a position steady enough to navigate by.
 *
 * A phone standing still reports a new spot about every second, scattered over 5 to 20 m. Each one
 * used to move the user and replan the route. Two steps fix that: a Kalman filter averages fixes by
 * how accurate the phone says they are, and the result is only passed on once it has moved further
 * than the noise could explain.
 */

export type Fix = {
  coordinate: Coordinate;
  /** The radius the phone is 68% sure of, in meters. */
  accuracy: number;
  /** When, in milliseconds. */
  time: number;
  /** Meters per second, when the phone knows it. */
  speed?: number | null;
};

/** How fast someone might be moving when the phone doesn't say: a brisk walk, with room for a bike. */
const UNKNOWN_SPEED = 2.5;
/** Below this the phone is telling us it isn't moving. */
const STILL_SPEED = 0.3;
/** After a gap this long (the phone was asleep) the old position says nothing about the new one. */
const FORGET_MS = 20_000;
/** A fix this vague (a cell tower, not GPS) is only used when there is nothing better. */
const VAGUE_METERS = 60;
/** The position moves on once it is this far from the last one passed on, or the accuracy if larger. */
const MIN_MOVE_METERS = 6;
const MAX_MOVE_METERS = 25;

/** Plain closures, so a test can make its own. `push` returns the new position, or null to stay put. */
export function createGpsFilter() {
  let at: Coordinate | null = null;
  let variance = 0;
  let lastTime = 0;
  let shown: Coordinate | null = null;
  let strays = 0;

  const reset = (fix: Fix) => {
    at = fix.coordinate;
    variance = fix.accuracy ** 2;
    lastTime = fix.time;
    strays = 0;
    shown = at;
    return shown;
  };

  return {
    push(fix: Fix): Coordinate | null {
      const accuracy = Math.max(fix.accuracy, 3);
      if (!at || fix.time - lastTime > FORGET_MS) return reset({ ...fix, accuracy });
      if (accuracy > VAGUE_METERS && accuracy > 2 * Math.sqrt(variance)) return null;

      const seconds = Math.max(0, fix.time - lastTime) / 1000;
      const speed = fix.speed == null ? UNKNOWN_SPEED : fix.speed < STILL_SPEED ? STILL_SPEED : Math.max(fix.speed, 1.5);
      const predicted = variance + seconds * speed ** 2;
      // Far outside what either could explain: once is a glitch, twice in a row means we really moved.
      const jump = distanceMeters(at, fix.coordinate);
      if (jump > 4 * Math.sqrt(predicted + accuracy ** 2)) {
        strays++;
        return strays >= 2 ? reset({ ...fix, accuracy }) : null;
      }
      strays = 0;
      const gain = predicted / (predicted + accuracy ** 2);
      at = {
        lat: at.lat + gain * (fix.coordinate.lat - at.lat),
        lng: at.lng + gain * (fix.coordinate.lng - at.lng),
      };
      variance = (1 - gain) * predicted;
      lastTime = fix.time;

      const enough = Math.min(Math.max(accuracy, MIN_MOVE_METERS), MAX_MOVE_METERS);
      if (shown && distanceMeters(shown, at) < enough) return null;
      shown = at;
      return shown;
    },
    /** Starts over with the next fix (a dropped pin was cleared). */
    forget() {
      at = null;
      shown = null;
    },
  };
}
