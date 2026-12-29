/** Colors and sizes for the drawn route. Kept here so both map tabs and the legends agree. */
export const ROUTE_COLORS = {
  /** The route line itself. Blue reads as "your path" on every map people already use. */
  line: '#3C87F7',
  /** Where the walk begins. */
  start: '#22C55E',
  /** Where it ends. */
  destination: '#E5484D',
  /** A place busy right now (Avoid crowds): amber, a caution rather than a stop. */
  crowd: '#F59E0B',
  /** An area closed for construction (src/data/closures.ts). */
  closed: '#C2410C',
} as const;

/**
 * The campus route's line, the wider stroke under it (so it stays readable over dark lots and buildings) and its
 * end markers, in screen pixels: one size at every zoom, so it neither thins out nor hides the buildings.
 */
export const ROUTE_SIZES_PX = { line: 5, casing: 9, marker: 10 } as const;

/** The same route drawn at one building's scale (the indoor map), where a unit is still ~2 m. */
export const INDOOR_ROUTE_SIZES = { line: 0.3, casing: 0.5, marker: 0.55 } as const;
