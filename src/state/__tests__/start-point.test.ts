import { startPointOrHere } from '@/state/start-point';

const ON_CAMPUS = { coordinate: { lat: 32.7318, lng: -97.111 }, source: 'gps' as const };
const DALLAS = { coordinate: { lat: 32.7767, lng: -96.797 }, source: 'gps' as const };

describe('where a route starts before anything is picked', () => {
  it('is where the user is standing, on campus', () => {
    expect(startPointOrHere(null, ON_CAMPUS)).toEqual({ kind: 'currentLocation' });
  });
  it('is left to ask when GPS is off or the user is somewhere else', () => {
    expect(startPointOrHere(null, null)).toBeNull();
    expect(startPointOrHere(null, DALLAS)).toBeNull();
  });
  it('is never put in place of a start that was picked', () => {
    const picked = { kind: 'building' as const, poiId: 'academic-pickard-hall' };
    expect(startPointOrHere(picked, ON_CAMPUS)).toBe(picked);
  });
});
