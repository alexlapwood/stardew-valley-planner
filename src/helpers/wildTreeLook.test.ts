import { wildTree } from "../__helpers__/trees";
import { testFarmMap } from "../__mocks__/testFarmMap";
import { getPlantedTreeLook } from "./tree";
import { getTreeSchedule } from "./treeGrowth";
import { isWildTreeFlipped } from "./wildTreeLook";

const seasons = [
  ["spring", 0],
  ["summer", 28],
  ["fall", 56],
  ["winter", 84],
] as const;

function planted(
  treeId: string,
  x: number,
  overrides: Partial<IPlantedTree> = {},
): IPlantedTree {
  return { datePlanted: 0, treeId, type: "tree", x, y: 10, ...overrides };
}

// All the trees are on row 10, each on its own tile.
function lookOn(
  plantedTree: IPlantedTree,
  date: number,
  others: readonly IPlantedTree[] = [],
) {
  const row = Object.fromEntries(
    [plantedTree, ...others].map((tree) => [tree.x, [tree]]),
  );
  const plan = {
    currentCrops: { 10: row },
    currentEquipment: {},
    farmMap: testFarmMap,
  };

  return getPlantedTreeLook(
    plantedTree,
    getTreeSchedule(plan, plantedTree),
    date,
  );
}

describe("the look of a wild tree", () => {
  it.each(seasons)(
    "shows a full-grown oak in %s with the tree and the shadow of the season, from the day it goes down",
    (season, date) => {
      const {
        matureOffset,
        seasons: sprites,
        shadowOffset,
      } = wildTree("oak_tree").sprites;
      const look = lookOn(planted("oak_tree", 10, { datePlanted: date }), date);

      expect(look).toMatchObject({
        fruit: [],
        isMature: true,
        shadow: { offset: shadowOffset, rect: sprites[season]?.shadow },
        sprite: { offset: matureOffset, rect: sprites[season]?.mature },
      });
      expect(look?.fruitRect).toBeUndefined();
    },
  );

  it("shows a mushroom tree as a stump with no shadow in winter, and as a tree again in spring", () => {
    const { seasons: sprites, stumpOffset } = wildTree("mushroom_tree").sprites;
    const mushroomTree = planted("mushroom_tree", 10);

    expect(lookOn(mushroomTree, 84)).toMatchObject({
      isMature: true,
      sprite: { offset: stumpOffset, rect: sprites.winter?.stump },
    });
    expect(lookOn(mushroomTree, 84)?.shadow).toBeUndefined();
    expect(lookOn(mushroomTree, 112)?.sprite.rect).toEqual(
      sprites.spring?.mature,
    );
  });

  it.each([
    ["an oak in summer", "oak_tree", "summer", 28],
    ["a mushroom tree in winter", "mushroom_tree", "winter", 84],
  ])(
    "shows %s that a full-grown tree keeps small as the small tree, with no shadow",
    (_, treeId, season, date) => {
      const { seasons: sprites, smallOffset } = wildTree(treeId).sprites;
      const look = lookOn(planted(treeId, 11, { datePlanted: 5 }), date, [
        planted("pine_tree", 10),
      ]);

      expect(look).toMatchObject({
        isMature: false,
        sprite: { offset: smallOffset, rect: sprites[season]?.small },
      });
      expect(look?.shadow).toBeUndefined();
    },
  );

  it("flips by the tile, the same way on each day, and not on every tile", () => {
    const tiles = Array.from({ length: 40 }, (_, x) => planted("oak_tree", x));
    const flips = tiles.map((tree) => lookOn(tree, 0)?.flipped);

    expect(flips).toEqual(tiles.map((tree) => isWildTreeFlipped(tree)));
    expect(tiles.map((tree) => lookOn(tree, 90)?.flipped)).toEqual(flips);
    expect(new Set(flips)).toEqual(new Set([true, false]));
  });

  it("does not flip a fruit tree", () => {
    expect(lookOn(planted("apple", 3), 0)?.flipped).toBe(false);
  });
});
