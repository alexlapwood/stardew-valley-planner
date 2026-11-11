// Sample data in the shape that the exporter gives the Free Cactus and the
// torches, for the tests to use until the game data has it.

const partRects = (count: number, y: number) =>
  Array.from({ length: count }, (_, index): TSpriteRect => [
    index * 16,
    y,
    16,
    16,
  ]);

export const testPlantParts: IPlantParts = {
  bottom: partRects(16, 4000),
  bottomOffset: [0, 0],
  middle: partRects(24, 4016),
  middleOffset: [-1, -8],
  top: partRects(24, 4032),
  topOffset: [-1, -24],
};

export const testFlame: IItemFlame = {
  frameMs: 100,
  frames: [0, 1, 2, 3].map((frame): TSpriteRect => [frame * 12, 4048, 12, 12]),
  offset: [3, -18.4],
};

export const torchIds = ["jungle_torch", "plain_torch", "stump_torch"];

function withSkinData(
  items: Record<string, IItem>,
  itemId: string,
  data: Partial<IItemSkin>,
): IItem {
  const item = items[itemId];
  const skins: IItem["skins"] = {};

  item.skinOrder.forEach((skin) => {
    const itemSkin = item.skins[skin];

    if (itemSkin !== undefined) {
      skins[skin] = { ...itemSkin, ...data };
    }
  });

  return { ...item, skins };
}

export function withPlantAndFlames(items: Record<string, IItem>) {
  return {
    ...items,
    cactus: withSkinData(items, "cactus", { plantParts: testPlantParts }),
    ...Object.fromEntries(
      torchIds.map((torchId) => [
        torchId,
        withSkinData(items, torchId, { flame: testFlame }),
      ]),
    ),
  };
}
