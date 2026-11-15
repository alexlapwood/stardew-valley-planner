// A bush of the farm map as a new plan has it, on day 0.
export function planBush(
  size: TBushSize,
  { x, y }: IFarmTile,
  more: Partial<IPlantedBush> = {},
): IPlantedBush {
  return {
    datePlanted: 0,
    destroyable: true,
    size,
    type: "bush",
    x,
    y,
    ...more,
  };
}

export function byTile<T extends IFarmTile>(things: readonly T[]) {
  const tiles: IFarmItems<T[]> = {};

  things.forEach((thing) => {
    const row = (tiles[thing.y] ??= {});

    row[thing.x] = [...(row[thing.x] ?? []), thing];
  });

  return tiles;
}
