import Svg, { Circle, Line, Path } from 'react-native-svg';

/** Small UI icons, in the tab icons' outline style (24-unit grid, round 2-unit strokes). Decorative:
 *  the button around one carries the accessibility label. */
export type IconName = 'search' | 'info' | 'close' | 'back' | 'chevronDown' | 'chevronRight';

export function Icon({ name, color, size = 20 }: { name: IconName; color: string; size?: number }) {
  const stroke = { stroke: color, strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' } as const;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      {name === 'search' ? (
        <>
          <Circle cx={11} cy={11} r={7} {...stroke} />
          <Line x1={16.5} y1={16.5} x2={21} y2={21} {...stroke} />
        </>
      ) : name === 'info' ? (
        <>
          <Circle cx={12} cy={12} r={9} {...stroke} />
          <Line x1={12} y1={11} x2={12} y2={16.5} {...stroke} />
          <Circle cx={12} cy={7.75} r={0.6} {...stroke} />
        </>
      ) : name === 'close' ? (
        <Path d="M6 6l12 12M18 6L6 18" {...stroke} />
      ) : name === 'back' ? (
        <Path d="M15 5l-7 7 7 7" {...stroke} />
      ) : name === 'chevronDown' ? (
        <Path d="M6 9l6 6 6-6" {...stroke} />
      ) : (
        <Path d="M9 6l6 6-6 6" {...stroke} />
      )}
    </Svg>
  );
}
