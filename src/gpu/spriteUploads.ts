import type { IMovingPart } from "../helpers/sprites";

export type TSpriteRange = readonly [from: number, to: number];

type TPartPlace = Pick<IMovingPart, "count" | "start">;

const minCapacity = 256;

// A few more sprites in 1 write cost less than 1 more writeBuffer call.
export const maxRangeGap = 64;

// The buffer grows by powers of 2, so that a plan that grows a little at a
// time does not make a new buffer on each change.
export function instanceCapacity(count: number) {
  let capacity = minCapacity;

  while (capacity < count) {
    capacity *= 2;
  }

  return capacity;
}

export function mergePartRanges(
  parts: readonly TPartPlace[],
  maxGap = maxRangeGap,
): TSpriteRange[] {
  const ranges: [number, number][] = [];
  const sorted = parts
    .filter(({ count }) => count > 0)
    .toSorted((a, b) => a.start - b.start);

  for (const { count, start } of sorted) {
    const last = ranges.at(-1);
    const end = start + count;

    if (last !== undefined && start - last[1] <= maxGap) {
      last[1] = Math.max(last[1], end);
    } else {
      ranges.push([start, end]);
    }
  }

  return ranges;
}

export const sameImages = (
  a: readonly CanvasImageSource[],
  b: readonly CanvasImageSource[],
) =>
  a === b ||
  (a.length === b.length && a.every((image, index) => image === b[index]));
