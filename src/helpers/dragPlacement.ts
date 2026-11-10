// x2, y2 is the tile where the drag started, and x1, y1 the tile under the
// cursor now.
export interface IDragRegion {
  x1: number;
  x2: number;
  y1: number;
  y2: number;
}

// at finds the thing of the drag on any tile of its box, so that a piece of
// furniture finds the pieces that it would go over.
export interface IPlacedInDrag<T> {
  at: (x: number, y: number) => T | undefined;
}

// A rule gets the things that the drag puts down before the candidate, so an
// item can keep a gap to the things of the same drag, as well as to the plan.
export type TDragRule<T> = (
  candidate: T,
  placedInDrag: IPlacedInDrag<T>,
) => boolean;

// The gap keeps the things of a drag apart (dragGap). add gets each thing
// that the drag puts down.
export interface IDragGap<T> {
  add?: (thing: T) => void;
  keeps: TDragRule<T>;
}

// canPlace has the rules for each thing, also the first. tilesOf gives the
// tiles of the box of a thing.
interface IDragRules<T> {
  canPlace: TDragRule<T>;
  gap?: IDragGap<T>;
  tilesOf?: (thing: T) => readonly IFarmTile[];
}

function stepsFrom(start: number, end: number) {
  const step = end < start ? -1 : 1;

  return Array.from(
    { length: Math.abs(end - start) + 1 },
    (_, index) => start + index * step,
  );
}

// The tiles start at the tile where the drag started, so that the things near
// it stay on their tiles while the drag grows.
export function getDragTiles(region: IDragRegion): IFarmTile[] {
  const { x1, x2, y1, y2 } = region;

  if (![x1, x2, y1, y2].every(Number.isFinite)) {
    return [];
  }

  const columns = stepsFrom(x2, x1);

  return stepsFrom(y2, y1).flatMap((y) => columns.map((x) => ({ x, y })));
}

const tileKey = (x: number, y: number) => `${x},${y}`;

const ownTile = (thing: IFarmTile): readonly IFarmTile[] => [thing];

// The first thing goes on the tile where the drag started whatever the gap
// says, so that a click always puts a thing down where it can. The gap goes
// before the other rules, so a tile that it skips is not a refused tile.
// skipped are the things that the gap leaves out.
export function placeAlongDrag<T extends IFarmTile>(
  candidates: readonly T[],
  { canPlace, gap, tilesOf = ownTile }: IDragRules<T>,
) {
  const placed: T[] = [];
  const refused: T[] = [];
  const skipped: T[] = [];
  const placedByTile = new Map<string, T>();
  const placedInDrag: IPlacedInDrag<T> = {
    at: (x, y) => placedByTile.get(tileKey(x, y)),
  };

  candidates.forEach((candidate, index) => {
    if (index > 0 && gap?.keeps(candidate, placedInDrag) === false) {
      skipped.push(candidate);
      return;
    }

    if (!canPlace(candidate, placedInDrag)) {
      refused.push(candidate);
      return;
    }

    placed.push(candidate);
    tilesOf(candidate).forEach(({ x, y }) => {
      placedByTile.set(tileKey(x, y), candidate);
    });
    gap?.add?.(candidate);
  });

  return { placed, refused, skipped };
}

export function squareAround({ x, y }: IFarmTile, radius: number) {
  return { x1: x - radius, x2: x + radius, y1: y - radius, y2: y + radius };
}
