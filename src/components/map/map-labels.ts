import type { LabelCandidate } from '@/components/map/label-placement';
import { poiLines } from '@/components/map/map-markup';
import { projectCoordinate, projectPath } from '@/components/map/projection';
import { isMotorcycleStall } from '@/constants/parking-permits';
import { CAMPUS_LOTS } from '@/data/campus-lots';
import type { Coordinate, PointOfInterest } from '@/types/map';

// Label sizes on screen, in pixels: a lot, an abbreviation ("NH", "ΔΖ") and a full name.
export const LOT_FONT_PX = 11;
export const ABBREVIATION_PX = 13;
export const NAME_PX = 11.5;
/** A name this far past the screen's edge can still reach in: half the longest one. */
export const NAME_REACH_PX = 90;

/** Which labels win a collision first: teaching buildings, then offices and halls, and so on. */
const CATEGORY_RANK: Record<PointOfInterest['category'], number> = {
  academic: 6,
  student: 5,
  administration: 5,
  residence: 4,
  misc: 4,
  greek: 3,
  apartment: 3,
  outdoor: 2,
};

/** A shape's bounding-box area in map units: within a rank, bigger places keep their labels. */
function boxArea(rings: Coordinate[][]): number {
  const points = rings.flatMap(projectPath);
  if (points.length === 0) return 0;
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  return (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys));
}

/** Every building and lot name that could be drawn. `lotsFirst`: lot names outrank buildings (Parking tab). */
export function labelCandidates(pois: PointOfInterest[], lotsFirst: boolean, isForced: (id: string) => boolean): LabelCandidate[] {
  return [
    ...pois.map((poi) => {
      const { x, y } = projectCoordinate(poi.labelAt ?? poi.coordinate);
      const lines = poiLines(poi);
      return {
        id: poi.id,
        x,
        y,
        lines,
        fontPx: lines.length === 1 && poi.abbreviation ? ABBREVIATION_PX : NAME_PX,
        priority: (lotsFirst ? 0 : 10) + CATEGORY_RANK[poi.category] + Math.min(boxArea(poi.footprints), 1e6) / 1e6,
        force: isForced(poi.id),
      };
    }),
    ...CAMPUS_LOTS.filter((lot) => !isMotorcycleStall(lot.id)).map((lot) => {
      const { x, y } = projectCoordinate(lot.labelAt ?? lot.coordinate);
      return {
        id: lot.id,
        x,
        y,
        lines: [lot.label],
        fontPx: LOT_FONT_PX,
        priority: (lotsFirst ? 10 : 0) + 1 + Math.min(boxArea(lot.footprints), 1e6) / 1e6,
        force: isForced(lot.id),
      };
    }),
  ];
}
