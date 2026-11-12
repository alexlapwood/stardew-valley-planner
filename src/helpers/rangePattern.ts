import type { IGapPattern } from "./gapPattern";
import { getRangeOffsets } from "./items";

export type TRangeKind = "crowRange" | "waterRange";

// covers tells if a thing covers the tile at dx, dy from its own tile, and
// size is the count of the tiles that it covers.
interface ICover {
  covers: (dx: number, dy: number) => boolean;
  reach: number;
  size: number;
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

const rangePatterns = new Map<string, IGapPattern | undefined>();

export function getRangePattern(kind: TRangeKind, range: IItemRange) {
  const rangeKey = `${kind} ${JSON.stringify(range)}`;

  if (!rangePatterns.has(rangeKey)) {
    rangePatterns.set(rangeKey, findRangePattern(kind, range));
  }

  return rangePatterns.get(rangeKey);
}
