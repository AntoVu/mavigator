import { flickCloses, nextVelocity, projectedDistance, releaseVelocity, rubberband } from '@/components/ui/drag-physics';

describe('projectedDistance', () => {
  it('is zero at rest and grows with speed, either way', () => {
    expect(projectedDistance(0)).toBe(0);
    expect(projectedDistance(1000)).toBeCloseTo(499, 0);
    expect(projectedDistance(-1000)).toBeCloseTo(-499, 0);
  });
});

describe('rubberband', () => {
  it('follows less and less the further past the edge', () => {
    expect(rubberband(0, 300)).toBe(0);
    const near = rubberband(20, 300);
    const far = rubberband(200, 300);
    expect(near).toBeGreaterThan(0);
    expect(near).toBeLessThan(20);
    expect(far / 200).toBeLessThan(near / 20);
    expect(rubberband(-50, 300)).toBeCloseTo(-rubberband(50, 300));
  });
});

describe('flickCloses', () => {
  it('closes past the distance, or on a flick that would carry it there', () => {
    expect(flickCloses(150, 0, 120)).toBe(true);
    expect(flickCloses(30, 0, 120)).toBe(false);
    expect(flickCloses(30, 600, 120)).toBe(true);
    // Dragged far, then flicked back up: stays open.
    expect(flickCloses(150, -800, 120)).toBe(false);
  });
});

describe('releaseVelocity', () => {
  it('drops the speed of a finger that stopped before letting go', () => {
    expect(releaseVelocity(1500, 16)).toBe(1500);
    expect(releaseVelocity(1500, 300)).toBe(0);
  });
});

describe('nextVelocity', () => {
  it('measures px/s from the moves, smoothing jitter', () => {
    expect(nextVelocity(0, 20, 200)).toBe(100);
    expect(nextVelocity(1000, 16, 16)).toBe(1000);
    expect(nextVelocity(0, 16, 16)).toBeCloseTo(700);
    expect(nextVelocity(500, 5, 0)).toBe(500);
  });
});
