/** What `npm run check:map` looks for. */

export const closuresDue = <T extends { checkBy: string }>(closures: readonly T[], today: Date): T[] =>
  closures.filter(({ checkBy }) => new Date(`${checkBy}T00:00:00`).getTime() <= today.getTime());

type Building = { id: string; name: string; category: string; footprints: unknown[] };
type Spot = { entranceOf?: string; beside?: string[] };

/** Buildings no walk ends at, and those it can only end beside. Fields and stadiums have no doors to miss. */
export function reach(pois: readonly Building[], nodes: readonly Spot[]): { noDoors: string[]; unreachable: string[] } {
  const doors = new Set(nodes.flatMap(({ entranceOf }) => entranceOf ?? []));
  const beside = new Set(nodes.flatMap((node) => node.beside ?? []));
  const buildings = pois.filter(({ category, footprints }) => category !== 'outdoor' && footprints.length > 0);
  return {
    noDoors: buildings.filter(({ id }) => !doors.has(id) && beside.has(id)).map(({ name }) => name),
    unreachable: buildings.filter(({ id }) => !doors.has(id) && !beside.has(id)).map(({ name }) => name),
  };
}
