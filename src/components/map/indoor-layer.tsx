import { Circle, G, Line, Polygon, Rect, Text } from 'react-native-svg';

import { projectCoordinate, projectPath } from '@/components/map/projection';
import { ROUTE_COLORS } from '@/constants/routing';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { useCampusGraph } from '@/routing/campus-graph';
import type { Coordinate, GateKind } from '@/types/map';

// Sizes in map units (about 2 m each), for the indoor map's building-sized view.
const WALL_WIDTH = 0.12;
const ROOM_FONT = 0.7;
const HIGHLIGHT_FONT = 1.3;
const CONNECTOR_SIZE = 0.9;
const ENTRANCE_RADIUS = 0.3;
const OBJECT_RADIUS = 0.45;
const GATE_WIDTH = 0.3;

/**
 * Room colors by type. Ordinary rooms are a quiet gray so the plan reads calmly; color is saved for
 * what people look for: restrooms (men blue, women pink, all-gender teal), stairs violet, elevators
 * orange, and pillars or filled-in walls in a warm stone.
 */
const ROOM_COLORS = {
  light: {
    room: '#8C96A5',
    label: '#3F4652',
    'restroom-men': '#2563EB',
    'restroom-women': '#DB2777',
    'restroom-all': '#0D9488',
    stairs: '#7C3AED',
    elevator: '#EA580C',
    solid: '#78716C',
  },
  dark: {
    room: '#7D8796',
    label: '#C9CFD8',
    'restroom-men': '#60A5FA',
    'restroom-women': '#F472B6',
    'restroom-all': '#2DD4BF',
    stairs: '#A78BFA',
    elevator: '#FB923C',
    solid: '#A8A29E',
  },
};
type RoomColorKey = keyof (typeof ROOM_COLORS)['light'];

/** A hallway door's bar by its rule: red where nobody passes, amber staff only, blue one way. */
const GATE_COLORS: Record<'light' | 'dark', Record<GateKind, string>> = {
  light: { emergency: '#B3261E', closed: '#B3261E', staff: '#A16207', oneWay: '#2563EB' },
  dark: { emergency: '#F2726A', closed: '#F2726A', staff: '#FBBF24', oneWay: '#60A5FA' },
};

/** The letters on an object's dot (and a typed restroom's). `other` uses its name's first letter. */
const OBJECT_GLYPHS: Record<string, string> = {
  'restroom-men': 'M',
  'restroom-women': 'W',
  'restroom-all': 'WC',
  vending: 'V',
  microwave: 'MW',
  water: 'WF',
  refill: 'BR',
  'water-refill': 'WR',
  seating: 'Se',
  study: 'St',
  lounge: 'L',
  printer: 'P',
  atm: '$',
  aed: '+',
};

type IndoorLayerProps = {
  poiId: string;
  level: string;
  /** Rooms that stand out (filled, number in bold): the destination in red, a start room in green. */
  highlightRooms?: { destination?: string; start?: string };
  /** Makes numbered rooms tappable (the building popup's inside view). Restrooms and stairs aren't. */
  onPressRoom?: (room: string) => void;
};

/**
 * One floor of one building as a floor plan: room outlines with their numbers inside (a restroom,
 * stairwell or elevator outline shows its letter instead), solid blocks
 * (pillars, filled-in walls) filled in, stairs and elevators with no outline as lettered squares,
 * entrances as rings, objects (and restrooms with no outline) as lettered dots, and hallway doors with a
 * rule as a colored bar across the hallway.
 * Drawn over the floor's outline and under the route. Hallways are not drawn: the space between
 * rooms reads as the corridor. A room with no outline yet shows its number at its door.
 */
export function IndoorLayer({ poiId, level, highlightRooms, onPressRoom }: IndoorLayerProps) {
  const endColor = (room: string | undefined) =>
    room === undefined
      ? undefined
      : room === highlightRooms?.destination
        ? ROUTE_COLORS.destination
        : room === highlightRooms?.start
          ? ROUTE_COLORS.start
          : undefined;
  const theme = useTheme();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const colors = ROOM_COLORS[scheme];
  // A room's color from its `use` (or an object's kind): a restroom by kind, stairs, elevator, else a numbered room.
  const colorOf = (use?: string) =>
    use && use in colors && use !== 'label' && use !== 'solid' ? colors[use as RoomColorKey] : use === 'restroom' ? colors['restroom-all'] : colors.room;
  const data = useCampusGraph(poiId).building(poiId);
  const plan = data?.plans[level];
  const rooms = plan?.rooms ?? [];
  const typed = rooms.filter((room) => room.use);
  const outlined = new Set(rooms.map((room) => room.room));
  const nodes = (data?.nodes ?? []).filter((node) => node.poiId === poiId && node.level === level);
  const toAttr = (ring: Coordinate[]) => projectPath(ring).map((p) => `${p.x},${p.y}`).join(' ');

  const connectorMark = (key: string, connector: string, at: Coordinate, size: number) => {
    const { x, y } = projectCoordinate(at);
    return (
      <G key={key}>
        <Rect x={x - size / 2} y={y - size / 2} width={size} height={size} rx={size / 5} fill={colorOf(connector)} />
        <Text x={x} y={y + size * 0.25} fontSize={size * 0.7} fontWeight="bold" textAnchor="middle" fill={theme.background}>
          {connector === 'elevator' ? 'E' : 'S'}
        </Text>
      </G>
    );
  };
  const objectMark = (key: string, glyph: string, at: Coordinate, radius: number, color?: string) => {
    const { x, y } = projectCoordinate(at);
    return (
      <G key={key}>
        <Circle cx={x} cy={y} r={radius} fill={color ?? theme.text} fillOpacity={color ? 1 : 0.6} />
        <Text
          x={x}
          y={y + radius * 0.35}
          fontSize={radius * (glyph.length > 1 ? 0.8 : 1.1)}
          fontWeight="bold"
          textAnchor="middle"
          fill={theme.background}>
          {glyph}
        </Text>
      </G>
    );
  };

  const press = (room: string | undefined) => (onPressRoom && room ? () => onPressRoom(room) : undefined);
  // `target`: a bigger invisible circle to tap, for a room with no outline (just its number at the door).
  const label = (key: string, text: string, at: Coordinate, fit: number, target = false) => {
    const highlight = endColor(text);
    const highlighted = !!highlight;
    const size = highlighted ? Math.min(HIGHLIGHT_FONT, fit * 1.5) : Math.min(ROOM_FONT, fit);
    const { x, y } = projectCoordinate(at);
    return (
      <G key={key} onPress={press(text)}>
        {target && onPressRoom ? <Circle cx={x} cy={y} r={ROOM_FONT * 1.6} fill={theme.text} fillOpacity={0} /> : null}
        <Text
          x={x}
          y={y + size * 0.35}
          fontSize={size}
          fontWeight={highlighted ? 'bold' : 'normal'}
          textAnchor="middle"
          fill={highlight ?? colors.label}>
          {text}
        </Text>
      </G>
    );
  };

  return (
    <G>
      {rooms.map((room, index) => {
        const highlight = endColor(room.room);
        const highlighted = !!highlight;
        const color = highlight ?? colorOf(room.use);
        return (
          <Polygon
            key={`room-${index}`}
            points={toAttr(room.ring)}
            fill={color}
            fillOpacity={highlighted ? 0.18 : room.use ? 0.2 : 0.07}
            stroke={color}
            strokeWidth={highlighted ? WALL_WIDTH * 2 : WALL_WIDTH}
            strokeLinejoin="round"
            onPress={room.use ? undefined : press(room.room)}
          />
        );
      })}
      {plan?.solids.map((ring, index) => (
        <Polygon
          key={`solid-${index}`}
          points={toAttr(ring)}
          fill={colors.solid}
          fillOpacity={0.55}
          stroke={colors.solid}
          strokeOpacity={0.8}
          strokeWidth={WALL_WIDTH}
          strokeLinejoin="round"
        />
      ))}
      {plan?.hallwayDoors?.map((gate, index) => {
        const [a, b] = projectPath(gate.span);
        return (
          <Line
            key={`gate-${index}`}
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            stroke={GATE_COLORS[scheme][gate.kind]}
            strokeWidth={GATE_WIDTH}
            strokeLinecap="round"
          />
        );
      })}
      {plan?.entrances.map((entrance, index) => {
        const { x, y } = projectCoordinate(entrance.at);
        return (
          <Circle
            key={`entrance-${index}`}
            cx={x}
            cy={y}
            r={ENTRANCE_RADIUS}
            fill={theme.background}
            stroke={theme.text}
            strokeWidth={WALL_WIDTH}
            opacity={entrance.exitOnly ? 0.35 : 0.9}
          />
        );
      })}
      {plan?.connectors.map((c, index) => connectorMark(`connector-${index}`, c.kind, c.at, CONNECTOR_SIZE))}
      {plan?.objects.map((object, index) =>
        objectMark(
          `object-${index}`,
          OBJECT_GLYPHS[object.kind] ?? (object.name ?? '?').charAt(0).toUpperCase(),
          object.at,
          OBJECT_RADIUS,
          object.kind.startsWith('restroom') ? colorOf(object.kind) : undefined
        )
      )}
      {typed.map((room, index) => {
        const size = Math.min(ringSpan(room.ring) * 0.7, CONNECTOR_SIZE * 1.5);
        return room.use === 'stairs' || room.use === 'elevator'
          ? connectorMark(`typed-${index}`, room.use, room.label, size)
          : objectMark(`typed-${index}`, OBJECT_GLYPHS[room.use!] ?? '?', room.label, size / 2, colorOf(room.use));
      })}
      {rooms
        .filter((room) => room.room && !room.use)
        .map((room, index) => label(`label-${index}`, room.room!, room.label, fitFont(room.ring, room.room!)))}
      {nodes
        .filter((node) => node.room && !node.restroom && !outlined.has(node.room))
        .map((node) => label(node.id, node.room!, node.coordinate, ROOM_FONT, true))}
    </G>
  );
}

/** The room's width and height in map units. */
function ringSize(ring: Coordinate[]): { width: number; height: number } {
  const points = projectPath(ring);
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  return { width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
}

/** The room's smaller side in map units: how big a centered icon can be. */
function ringSpan(ring: Coordinate[]): number {
  const { width, height } = ringSize(ring);
  return Math.min(width, height);
}

/** The largest font (map units) at which `text` fits across the room's width and height. */
function fitFont(ring: Coordinate[], text: string): number {
  const { width, height } = ringSize(ring);
  // A digit is about 0.6 of the font size wide.
  return Math.min((width * 0.85) / (text.length * 0.6), height * 0.6);
}
