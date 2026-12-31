import { at } from '@/routing/__fixtures__/indoor-graph';
import { distanceMeters } from '@/routing/geo';
import { createGpsFilter } from '@/routing/gps-filter';
import type { Coordinate } from '@/types/map';

/** The same made-up noise every run: about normal, `sigma` meters each way. */
function noise(seed: number, sigma: number) {
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  return () => Math.sqrt(-2 * Math.log(random())) * Math.cos(2 * Math.PI * random()) * sigma;
}

describe('the GPS filter', () => {
  it('holds still while the phone does, though every fix is somewhere else', () => {
    const wobble = noise(7, 8);
    const filter = createGpsFilter();
    let moves = 0;
    let shown: Coordinate = at(0, 0);
    for (let second = 0; second < 120; second++) {
      const next = filter.push({ coordinate: at(wobble(), wobble()), accuracy: 12, time: second * 1000 });
      if (next) shown = next;
      if (next && second > 0) moves++;
    }
    expect(moves).toBeLessThan(6);
    expect(distanceMeters(shown, at(0, 0))).toBeLessThan(15);
  });

  it('keeps up with a walk', () => {
    const wobble = noise(11, 4);
    const filter = createGpsFilter();
    let shown: Coordinate = at(0, 0);
    for (let second = 0; second <= 120; second++) {
      shown = filter.push({ coordinate: at(second * 1.4 + wobble(), wobble()), accuracy: 6, time: second * 1000 }) ?? shown;
      expect(distanceMeters(shown, at(second * 1.4, 0))).toBeLessThan(20);
    }
  });

  it('ignores one wild fix, and believes two', () => {
    const filter = createGpsFilter();
    filter.push({ coordinate: at(0, 0), accuracy: 5, time: 0 });
    expect(filter.push({ coordinate: at(300, 0), accuracy: 5, time: 1000 })).toBeNull();
    expect(filter.push({ coordinate: at(301, 0), accuracy: 5, time: 2000 })).toEqual(at(301, 0));
  });

  it('prefers what it has to a fix from a cell tower', () => {
    const filter = createGpsFilter();
    filter.push({ coordinate: at(0, 0), accuracy: 8, time: 0 });
    expect(filter.push({ coordinate: at(90, 0), accuracy: 400, time: 1000 })).toBeNull();
  });

  it('starts over after a long gap', () => {
    const filter = createGpsFilter();
    filter.push({ coordinate: at(0, 0), accuracy: 8, time: 0 });
    expect(filter.push({ coordinate: at(500, 0), accuracy: 8, time: 60_000 })).toEqual(at(500, 0));
  });
});
