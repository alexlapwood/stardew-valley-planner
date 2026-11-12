// reach is the farthest that a check looks from a tile, across and down.
interface IReach {
  x: number;
  y: number;
}

// The tiles go in buckets as big as the reach, so a check looks only in the
// 9 buckets around a tile.
export function createTileBuckets<T extends IFarmTile>(reach: IReach) {
  const buckets = new Map<string, T[]>();
  const bucketKey = ({ x, y }: IFarmTile, dx = 0, dy = 0) => {
    const column = Math.floor(x / (reach.x + 1)) + dx;
    const row = Math.floor(y / (reach.y + 1)) + dy;

    return `${column},${row}`;
  };

  return {
    add: (tile: T) => {
      const key = bucketKey(tile);
      const bucket = buckets.get(key);

      if (bucket === undefined) {
        buckets.set(key, [tile]);
      } else {
        bucket.push(tile);
      }
    },
    someNear: (tile: IFarmTile, test: (other: T) => boolean) =>
      [-1, 0, 1].some((dy) =>
        [-1, 0, 1].some((dx) =>
          (buckets.get(bucketKey(tile, dx, dy)) ?? []).some(test),
        ),
      ),
  };
}
