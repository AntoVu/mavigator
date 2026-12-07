import { useEffect, useRef } from 'react';
import { Platform, type View } from 'react-native';
import { Gesture } from 'react-native-gesture-handler';
import { useAnimatedStyle, useSharedValue, withDecay, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { computeFocalZoom, getMaxTranslate, wheelZoomFactor } from '@/components/map/map-geometry';
import type { MapTransform } from '@/components/map/map-viewport';

/** How long animateTransform's glide takes. */
const FLY_MS = 600;
/** A zoom button's step: quick, since it answers a click. */
const STEP_MS = 200;
/**
 * Letting go mid-swipe keeps the map moving and slows it to a stop, as Apple and Google Maps do.
 * Slower releases than this stop dead, so careful positioning stays put. Deceleration is
 * withDecay's per-millisecond factor: lower stops sooner.
 */
const FLING_MIN_SPEED = 200;
const FLING_DECELERATION = 0.996;

type PanZoomOptions = {
  /** The drawing's size at scale 1, and its container's, in pixels. */
  baseWidth: number;
  baseHeight: number;
  containerWidth: number;
  containerHeight: number;
  /** Zoom limits; the campus map's when left out. */
  minScale?: number;
  maxScale?: number;
  /** Pixels the drawing may be dragged past its edge; 0 when left out (see getMaxTranslate). */
  panSlack?: number;
  /** Where the drawing starts; scale 1, centered when left out. */
  initialTransform?: MapTransform;
  /** Called on the JS thread when a pan or pinch starts, and with where it ended. */
  onGestureStart: () => void;
  onGestureEnd: (scale: number, translateX: number, translateY: number) => void;
};

/**
 * One-finger pan and two-finger pinch zoom (about the fingers' midpoint) for a map drawn inside
 * a fixed container. Shared by the campus map and the indoor map. The gesture callbacks run on
 * the UI thread, so everything they call must be a worklet taking plain numbers (see
 * map-geometry.ts).
 */
export function usePanZoom({
  baseWidth,
  baseHeight,
  containerWidth,
  containerHeight,
  minScale,
  maxScale,
  panSlack = 0,
  initialTransform,
  onGestureStart,
  onGestureEnd,
}: PanZoomOptions) {
  const translateX = useSharedValue(initialTransform?.translateX ?? 0);
  const translateY = useSharedValue(initialTransform?.translateY ?? 0);
  const scale = useSharedValue(initialTransform?.scale ?? 1);
  const savedTranslateX = useSharedValue(0);
  const savedTranslateY = useSharedValue(0);
  const savedScale = useSharedValue(1);
  const pinchStartFocalX = useSharedValue(0);
  const pinchStartFocalY = useSharedValue(0);
  const pinchReleased = useSharedValue(false);
  // Axes still gliding after a fling (0 when none), so the swipe ends once, when both stop.
  const glidingAxes = useSharedValue(0);

  // A finger touching down (or a pinch) stops a glide where it is, and ends the swipe that
  // started it, so the tap guard and the saved view hear about it.
  const stopGlide = () => {
    'worklet';
    if (glidingAxes.get() === 0) return;
    glidingAxes.set(0);
    translateX.set(translateX.get());
    translateY.set(translateY.get());
    scheduleOnRN(onGestureEnd, scale.get(), translateX.get(), translateY.get());
  };

  // One finger pans. Two-finger movement is handled by the pinch gesture
  // below (it tracks the fingers' midpoint), so pan must not also react to it
  // or the two would fight over translateX/Y.
  const panGesture = Gesture.Pan()
    .maxPointers(1)
    .minDistance(4)
    .onBegin(stopGlide)
    .onStart(() => {
      savedTranslateX.set(translateX.get());
      savedTranslateY.set(translateY.get());
      scheduleOnRN(onGestureStart);
    })
    .onUpdate((event) => {
      const { x: maxTranslateX, y: maxTranslateY } = getMaxTranslate(
        scale.get(),
        baseWidth,
        baseHeight,
        containerWidth,
        containerHeight,
        panSlack
      );
      translateX.set(Math.min(Math.max(savedTranslateX.get() + event.translationX, -maxTranslateX), maxTranslateX));
      translateY.set(Math.min(Math.max(savedTranslateY.get() + event.translationY, -maxTranslateY), maxTranslateY));
    })
    .onEnd((event) => {
      if (Math.hypot(event.velocityX, event.velocityY) < FLING_MIN_SPEED) {
        scheduleOnRN(onGestureEnd, scale.get(), translateX.get(), translateY.get());
        return;
      }
      const { x: maxX, y: maxY } = getMaxTranslate(scale.get(), baseWidth, baseHeight, containerWidth, containerHeight, panSlack);
      // The swipe ends (view saved, taps allowed) once both axes stop. A glide cut short by
      // stopGlide or a jump ends unfinished, and whatever cut it reports the end instead.
      const settled = (finished?: boolean) => {
        'worklet';
        if (!finished || glidingAxes.get() === 0) return;
        glidingAxes.set(glidingAxes.get() - 1);
        if (glidingAxes.get() === 0) scheduleOnRN(onGestureEnd, scale.get(), translateX.get(), translateY.get());
      };
      const decay = { deceleration: FLING_DECELERATION };
      glidingAxes.set(2);
      translateX.set(withDecay({ ...decay, velocity: event.velocityX, clamp: [-maxX, maxX] }, settled));
      translateY.set(withDecay({ ...decay, velocity: event.velocityY, clamp: [-maxY, maxY] }, settled));
    });

  // Zoom about the point between the fingers (math in map-geometry.ts).
  const pinchGesture = Gesture.Pinch()
    .onBegin(stopGlide)
    .onStart((event) => {
      savedScale.set(scale.get());
      savedTranslateX.set(translateX.get());
      savedTranslateY.set(translateY.get());
      pinchStartFocalX.set(event.focalX);
      pinchStartFocalY.set(event.focalY);
      pinchReleased.set(false);
      scheduleOnRN(onGestureStart);
    })
    .onUpdate((event) => {
      // Once either finger lifts, the reported focal point jumps from the
      // midpoint to the remaining finger, which would yank the map to it.
      // Latch and ignore the rest of this pinch, so a slightly staggered
      // release just leaves the map where the two-finger gesture ended.
      if (event.numberOfPointers < 2) {
        pinchReleased.set(true);
      }
      if (pinchReleased.get()) {
        return;
      }

      const next = computeFocalZoom({
        savedScale: savedScale.get(),
        savedTranslateX: savedTranslateX.get(),
        savedTranslateY: savedTranslateY.get(),
        startFocalX: pinchStartFocalX.get(),
        startFocalY: pinchStartFocalY.get(),
        focalX: event.focalX,
        focalY: event.focalY,
        pinchScale: event.scale,
        baseWidth,
        baseHeight,
        containerWidth,
        containerHeight,
        minScale,
        maxScale,
        panSlack,
      });
      scale.set(next.scale);
      translateX.set(next.translateX);
      translateY.set(next.translateY);
    })
    .onEnd(() => {
      scheduleOnRN(onGestureEnd, scale.get(), translateX.get(), translateY.get());
    });

  /**
   * Jumps to a pan/zoom, e.g. a remembered view or back to the start. Declared before
   * useAnimatedStyle on purpose: react-hooks/immutability rejects writing a shared value after a
   * hook has captured it.
   */
  const endGlide = () => {
    if (glidingAxes.get() === 0) return;
    glidingAxes.set(0);
    onGestureEnd(scale.get(), translateX.get(), translateY.get());
  };
  const applyTransform = (next: MapTransform) => {
    endGlide();
    scale.set(next.scale);
    savedScale.set(next.scale);
    translateX.set(next.translateX);
    translateY.set(next.translateY);
    savedTranslateX.set(next.translateX);
    savedTranslateY.set(next.translateY);
  };

  /**
   * Glides to a pan/zoom (a search flying to a building), then calls `onDone` on the JS thread. It
   * also runs when a finger or a jump cuts the glide short, so whatever was waiting still happens.
   */
  const animateTransform = (next: MapTransform, onDone: () => void, duration = FLY_MS) => {
    endGlide();
    const timing = { duration };
    savedScale.set(next.scale);
    savedTranslateX.set(next.translateX);
    savedTranslateY.set(next.translateY);
    scale.set(withTiming(next.scale, timing));
    translateX.set(withTiming(next.translateX, timing));
    translateY.set(withTiming(next.translateY, timing, () => scheduleOnRN(onDone)));
  };

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.get() },
      { translateY: translateY.get() },
      { scale: scale.get() },
    ],
  }));

  /**
   * Desktop zoom on web: the mouse wheel, or a trackpad pinch (which browsers send as a wheel with
   * ctrlKey), zooms about the cursor. Pass wheelRef to the map's static container View (the same box
   * the gestures use), not the moving map. One listener is added on mount and calls the latest
   * handler, so it always sees the current size (react-native-web drops a ref callback's cleanup,
   * which piled up stale listeners). Last in the hook so react-hooks/immutability allows the
   * writes above it. Not passive, so preventDefault keeps the page and the
   * browser's own ctrl+wheel zoom out of it.
   */
  const wheelRef = useRef<View>(null);
  const handleWheel = useRef<(event: WheelEvent) => void>(() => {});
  // The pan/zoom after zooming by `factor` about a container point, within the limits.
  const zoomedAbout = (factor: number, x: number, y: number) =>
    computeFocalZoom({
      savedScale: scale.get(),
      savedTranslateX: translateX.get(),
      savedTranslateY: translateY.get(),
      startFocalX: x,
      startFocalY: y,
      focalX: x,
      focalY: y,
      pinchScale: factor,
      baseWidth,
      baseHeight,
      containerWidth,
      containerHeight,
      minScale,
      maxScale,
      panSlack,
    });
  useEffect(() => {
    handleWheel.current = (event) => {
      event.preventDefault();
      const rect = (wheelRef.current as unknown as HTMLElement).getBoundingClientRect();
      onGestureStart();
      applyTransform(zoomedAbout(wheelZoomFactor(event.deltaY, event.deltaMode, event.ctrlKey), event.clientX - rect.left, event.clientY - rect.top));
      onGestureEnd(scale.get(), translateX.get(), translateY.get());
    };
  });
  useEffect(() => {
    const element = wheelRef.current as unknown as HTMLElement | null;
    if (Platform.OS !== 'web' || !element) return;
    const onWheel = (event: WheelEvent) => handleWheel.current(event);
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
  }, []);

  /** Glides in (factor > 1) or out about the middle of the view: the zoom buttons. */
  const zoomBy = (factor: number) =>
    animateTransform(zoomedAbout(factor, containerWidth / 2, containerHeight / 2), () =>
      onGestureEnd(scale.get(), translateX.get(), translateY.get()),
      STEP_MS
    );

  return { panGesture, pinchGesture, animatedStyle, applyTransform, animateTransform, wheelRef, zoomBy, scale, translateX, translateY };
}
