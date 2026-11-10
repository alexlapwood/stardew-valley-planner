import { isOnDay } from "./daySpan";
import type { IDragGap } from "./dragPlacement";
import { forEachFarmItem, getFarmItemDays } from "./farm";
import { getBoxSize, isFurnitureItem } from "./furniture";
import { getItemSkin, getRangeOffsets } from "./items";

// The things of a drag go on the tiles that are whole steps of (across, 0)
// and (shift, down) from the first thing.
export interface IGapPattern {
  across: number;
  down: number;
  shift: number;
}

// rangeKey names the range of the thing, so that the things of the plan with
// the same range keep the new things away. A piece of furniture has no
// range.
export interface IItemGap {
  pattern: IGapPattern;
  rangeKey?: string;
}

type TBoxedItem = Pick<IInstalledEquipment, "equipmentId" | "skin" | "turn">;

type TRangeKind = "crowRange" | "waterRange";

// covers tells if a thing covers the tile at dx, dy from its own tile, and
// size is the count of the tiles that it covers.
interface ICover {
  covers: (dx: number, dy: number) => boolean;
  reach: number;
  size: number;
}

const rangeKinds: readonly TRangeKind[] = ["waterRange", "crowRange"];

const modulo = (value: number, divisor: number) =>
  ((value % divisor) + divisor) % divisor;

function greatestDivisor(a: number, b: number): number {
  return b === 0 ? a : greatestDivisor(b, a % b);
}

export function isPatternOffset(
  { across, down, shift }: IGapPattern,
  dx: number,
  dy: number,
) {
  return (
    modulo(dy, down) === 0 && modulo(dx - (dy / down) * shift, across) === 0
  );
}

// The reach is 1 tile less than the pattern takes to come back to the same
// column and to the same row. Then each tile of a drag that is off the
// pattern has an earlier thing in reach, also in a drag of 1 row or of 1
// column, so the drag makes the whole pattern.
export function getGapReach({ across, down, shift }: IGapPattern) {
  const rowsToRepeat = across / greatestDivisor(across, modulo(shift, across));

  return { x: across - 1, y: down * rowsToRepeat - 1 };
}

// The square of the shortest distance between 2 things of the pattern. The
// shortest step is no longer than (across, 0), so it goes at most across
// tiles down.
function getPatternSpacing({ across, down, shift }: IGapPattern) {
  const rows = Array.from(
    { length: Math.floor(across / down) },
    (_, index) => index + 1,
  );

  return Math.min(
    across * across,
    ...rows.map((row) => {
      const dx = modulo(row * shift, across);

      return Math.min(dx, across - dx) ** 2 + (row * down) ** 2;
    }),
  );
}

function makeCover(offsets: readonly TTileOffset[]): ICover {
  const reach = Math.max(0, ...offsets.flat().map(Math.abs));
  const width = reach * 2 + 1;
  const grid = new Uint8Array(width * width);
  const indexOf = (dx: number, dy: number) => (dy + reach) * width + dx + reach;
  const ownTile: TTileOffset = [0, 0];

  [...offsets, ownTile].forEach(([dx, dy]) => {
    grid[indexOf(dx, dy)] = 1;
  });

  return {
    covers: (dx, dy) =>
      Math.abs(dx) <= reach &&
      Math.abs(dy) <= reach &&
      grid[indexOf(dx, dy)] === 1,
    reach,
    size: grid.reduce((count, cell) => count + cell, 0),
  };
}

function isTileCovered(
  { covers, reach }: ICover,
  { across, down, shift }: IGapPattern,
  { x, y }: IFarmTile,
) {
  const lastRow = Math.floor((y + reach) / down);

  for (let row = Math.ceil((y - reach) / down); row <= lastRow; row += 1) {
    const rowStart = row * shift;
    const lastStep = Math.floor((x + reach - rowStart) / across);

    for (
      let step = Math.ceil((x - reach - rowStart) / across);
      step <= lastStep;
      step += 1
    ) {
      if (covers(x - rowStart - step * across, y - row * down)) {
        return true;
      }
    }
  }

  return false;
}

// Each tile is a whole number of steps from 1 tile of the box across by
// down, so the pattern covers all the tiles when it covers that box.
function coversAll(cover: ICover, pattern: IGapPattern) {
  for (let y = 0; y < pattern.down; y += 1) {
    for (let x = 0; x < pattern.across; x += 1) {
      if (!isTileCovered(cover, pattern, { x, y })) {
        return false;
      }
    }
  }

  return true;
}

// The boxes of an area that can cover with a range of the side, the
// squarest box first and then the widest. With rows that are shifted, a box
// can be up to 2 sides wide.
function getBoxSides(area: number, side: number) {
  return Array.from({ length: area }, (_, index) => index + 1)
    .filter((across) => area % across === 0)
    .map((across) => ({ across, down: area / across }))
    .filter(({ across, down }) => across <= side * 2 && down <= side)
    .toSorted(
      (a, b) =>
        Math.abs(a.across - a.down) - Math.abs(b.across - b.down) ||
        b.across - a.across,
    );
}

// A Sprinkler pattern can be 1 of 2 mirror diagonals that water the same
// tiles. The shift to the left goes first, so that the diagonal is the one
// of x + 2y.
function getTilingShifts(across: number) {
  return Array.from({ length: Math.floor(across / 2) + 1 }, (_, step) =>
    step === 0 || step * 2 === across ? [step] : [-step, step],
  ).flat();
}

// The pattern that covers all the tiles with the fewest Sprinklers, with any
// shift. A pattern with fewer things than 1 for each tile that a range
// covers can not cover all the tiles.
function findTilingPattern(cover: ICover) {
  const side = cover.reach * 2 + 1;

  for (let area = cover.size; area > 1; area -= 1) {
    for (const { across, down } of getBoxSides(area, side)) {
      for (const shift of getTilingShifts(across)) {
        const pattern = { across, down, shift };

        if (coversAll(cover, pattern)) {
          return pattern;
        }
      }
    }
  }

  return undefined;
}

// Rows that are half a step apart need fewer scarecrows, but a square
// pattern keeps the rows and the columns of the scarecrows in line.
function findSquarePattern(cover: ICover) {
  for (let step = cover.reach * 2 + 1; step > 1; step -= 1) {
    const pattern = { across: step, down: step, shift: 0 };

    if (coversAll(cover, pattern)) {
      return pattern;
    }
  }

  return undefined;
}

const findPatternByKind: Record<
  TRangeKind,
  (cover: ICover) => IGapPattern | undefined
> = {
  crowRange: findSquarePattern,
  waterRange: findTilingPattern,
};

export function findRangePattern(
  kind: TRangeKind,
  range: IItemRange,
): IGapPattern | undefined {
  return findPatternByKind[kind](makeCover(getRangeOffsets(range)));
}

function findRange({ equipmentId, skin }: TBoxedItem) {
  const itemSkin = getItemSkin(equipmentId, skin);

  for (const kind of rangeKinds) {
    const range = itemSkin?.[kind];

    if (range !== undefined) {
      return { kind, range, rangeKey: `${kind} ${JSON.stringify(range)}` };
    }
  }

  return undefined;
}

const rangeKeys = new Map<string, string | undefined>();
const rangePatterns = new Map<string, IGapPattern | undefined>();

function getRangeKey(thing: TBoxedItem) {
  const key = `${thing.equipmentId} ${thing.skin}`;

  if (!rangeKeys.has(key)) {
    rangeKeys.set(key, findRange(thing)?.rangeKey);
  }

  return rangeKeys.get(key);
}

function getRangeGap(thing: TBoxedItem): IItemGap | undefined {
  const found = findRange(thing);

  if (found === undefined) {
    return undefined;
  }

  const { kind, range, rangeKey } = found;

  if (!rangePatterns.has(rangeKey)) {
    rangePatterns.set(rangeKey, findRangePattern(kind, range));
  }

  const pattern = rangePatterns.get(rangeKey);

  return pattern === undefined ? undefined : { pattern, rangeKey };
}

// A piece of furniture keeps its box clear, in its turn. A thing with a
// water or a crow range keeps the pattern of its range. All other things go
// on each tile.
function getBoxGap(thing: TBoxedItem): IItemGap {
  const { height, width } = getBoxSize(thing);

  return { pattern: { across: width, down: height, shift: 0 } };
}

export function getItemGap(thing: TBoxedItem): IItemGap | undefined {
  const gap = isFurnitureItem(thing.equipmentId)
    ? getBoxGap(thing)
    : getRangeGap(thing);

  return gap === undefined || gap.pattern.across * gap.pattern.down === 1
    ? undefined
    : gap;
}

function findOldTiles(
  currentEquipment: IFarmEquipment,
  rangeKey: string,
  date: number,
) {
  const tiles: IFarmTile[] = [];

  forEachFarmItem(currentEquipment, (old) => {
    if (isOnDay(getFarmItemDays(old), date) && getRangeKey(old) === rangeKey) {
      tiles.push({ x: old.x, y: old.y });
    }
  });

  return tiles;
}

// The tiles go in buckets as big as the reach, so a check looks only in the
// 9 buckets around a tile.
function createTileBuckets(reach: ReturnType<typeof getGapReach>) {
  const buckets = new Map<string, IFarmTile[]>();
  const bucketKey = ({ x, y }: IFarmTile, dx = 0, dy = 0) => {
    const column = Math.floor(x / (reach.x + 1)) + dx;
    const row = Math.floor(y / (reach.y + 1)) + dy;

    return `${column},${row}`;
  };

  return {
    add: ({ x, y }: IFarmTile) => {
      const key = bucketKey({ x, y });
      const bucket = buckets.get(key);

      if (bucket === undefined) {
        buckets.set(key, [{ x, y }]);
      } else {
        bucket.push({ x, y });
      }
    },
    someNear: (tile: IFarmTile, test: (other: IFarmTile) => boolean) =>
      [-1, 0, 1].some((dy) =>
        [-1, 0, 1].some((dx) =>
          (buckets.get(bucketKey(tile, dx, dy)) ?? []).some(test),
        ),
      ),
  };
}

// A thing of the drag keeps the gap when each thing of the drag in its reach
// is a whole number of steps away. An old thing does not move the pattern of
// the drag: it only keeps the new things half as far away as 2 things of the
// pattern are. With the full distance, an old thing off the pattern also
// keeps away new things that its own range does not stand in for, so the
// drag leaves more tiles without cover. An old thing that is that close is
// in reach, because (across, 0) and the step back to the same column are
// steps of the pattern.
export function createPatternGap(
  pattern: IGapPattern,
  oldTiles: readonly IFarmTile[] = [],
): IDragGap<IFarmTile> {
  const reach = getGapReach(pattern);
  const oldSpacing = getPatternSpacing(pattern) / 4;
  const dragTiles = createTileBuckets(reach);
  const old = createTileBuckets(reach);
  const clashes = (tile: IFarmTile) => (other: IFarmTile) => {
    const dx = tile.x - other.x;
    const dy = tile.y - other.y;

    return (
      Math.abs(dx) <= reach.x &&
      Math.abs(dy) <= reach.y &&
      !isPatternOffset(pattern, dx, dy)
    );
  };
  const isTooClose = (tile: IFarmTile) => (other: IFarmTile) =>
    (tile.x - other.x) ** 2 + (tile.y - other.y) ** 2 < oldSpacing;

  oldTiles.forEach(old.add);

  return {
    add: dragTiles.add,
    // A tile of the pattern that an old thing keeps empty still holds its
    // place in the pattern, or the next tiles would start a new pattern
    // that is not in line with the press tile.
    keeps: (tile) => {
      if (dragTiles.someNear(tile, clashes(tile))) {
        return false;
      }

      if (old.someNear(tile, isTooClose(tile))) {
        dragTiles.add(tile);

        return false;
      }

      return true;
    },
  };
}

// The gap of a drag of the thing, with the things of the plan that have the
// same range and show on its start day. currentEquipment is the equipment
// as it shows.
export function getDragGap(
  thing: IInstalledEquipment,
  currentEquipment: IFarmEquipment,
): IDragGap<IFarmTile> | undefined {
  const gap = getItemGap(thing);

  if (gap === undefined) {
    return undefined;
  }

  return createPatternGap(
    gap.pattern,
    gap.rangeKey === undefined
      ? []
      : findOldTiles(currentEquipment, gap.rangeKey, thing.dateInstalled),
  );
}
