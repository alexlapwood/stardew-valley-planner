interface ITileThings<T> {
  things: T[];
  tile: IFarmTile;
}

export type TTileIndex<T> = Map<string, ITileThings<T>>;

const tileKey = ({ x, y }: IFarmTile) => `${x},${y}`;

export function addTo<T>(index: TTileIndex<T>, { x, y }: IFarmTile, thing: T) {
  const entry = index.get(tileKey({ x, y }));

  if (entry === undefined) {
    index.set(tileKey({ x, y }), { things: [thing], tile: { x, y } });
  } else {
    entry.things.push(thing);
  }
}

export function thingsAt<T>(
  index: TTileIndex<T>,
  tile: IFarmTile,
): readonly T[] {
  return index.get(tileKey(tile))?.things ?? [];
}
