import { Circle, G } from 'react-native-svg';

import { ROUTE_COLORS } from '@/constants/routing';

type UserLocationMarkerProps = {
  /** Already projected into SVG points (see CampusMapView). */
  x: number;
  y: number;
  /** A hand-dropped pin is drawn differently, so it is never mistaken for a real fix. */
  pinned: boolean;
  /** Screen pixels per map unit: the dot keeps one size on screen, as on every map people use. */
  unitPx: number;
};

/** Where the user is: a filled dot for a device fix, a hollow one for a dropped pin. */
export function UserLocationMarker({ x, y, pinned, unitPx }: UserLocationMarkerProps) {
  const px = (size: number) => size / unitPx;
  return (
    <G>
      <Circle cx={x} cy={y} r={px(22)} fill={ROUTE_COLORS.line} fillOpacity={0.16} />
      {/* A white edge, whatever the theme, lifts the dot off buildings and the route. */}
      <Circle cx={x} cy={y} r={px(10)} fill="#ffffff" />
      <Circle cx={x} cy={y} r={px(7)} fill={ROUTE_COLORS.line} />
      {pinned ? <Circle cx={x} cy={y} r={px(3.5)} fill="#ffffff" /> : null}
    </G>
  );
}
