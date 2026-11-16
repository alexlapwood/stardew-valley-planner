import { grass as grassData } from "../data/game/grass.json";
import { trees } from "../data/game/trees.json";
import { pickAt } from "./tileHash";

const randomTreeKey = "random";

const randomTreeSeed = 0x3c6ef372;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isTilePair(value: unknown) {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    Number.isInteger(value[0]) &&
    Number.isInteger(value[1])
  );
}

function isTileLists(value: unknown, isKey: (key: string) => boolean) {
  return (
    isRecord(value) &&
    Object.entries(value).every(
      ([key, tiles]) =>
        isKey(key) && Array.isArray(tiles) && tiles.every(isTilePair),
    )
  );
}

const isWildTreeId = (treeId: unknown) =>
  typeof treeId === "string" &&
  Object.hasOwn(trees, treeId) &&
  trees[treeId].type === "wildTree";

const isTreeKey = (key: string) => key === randomTreeKey || isWildTreeId(key);

const isGrassType = (key: string): key is TGrassType =>
  Object.hasOwn(grassData.types, key);

// A random tree needs the types that the game rolls from.
function hasTreeTypes(randomTrees: unknown, mapTrees: unknown) {
  const randomTiles = isRecord(mapTrees) ? mapTrees[randomTreeKey] : undefined;
  const hasRandom = Array.isArray(randomTiles) && randomTiles.length > 0;

  if (randomTrees === undefined) {
    return !hasRandom;
  }

  return (
    Array.isArray(randomTrees) &&
    randomTrees.length > 0 &&
    randomTrees.every(isWildTreeId)
  );
}

export function hasFarmPlants({
  grass,
  randomTrees,
  trees: mapTrees,
  youngTrees,
}: Record<string, unknown>) {
  return (
    isTileLists(mapTrees, isTreeKey) &&
    hasTreeTypes(randomTrees, mapTrees) &&
    (youngTrees === undefined || isTileLists(youngTrees, isWildTreeId)) &&
    isTileLists(grass, isGrassType)
  );
}

const byRowThenColumn = (a: IFarmTile, b: IFarmTile) => a.y - b.y || a.x - b.x;

// The game rolls the type of a random tree from the save, and the plan has no
// save, so a hash of the tile stands in for the roll.
function toFarmTree(
  key: string,
  randomTrees: readonly string[],
  [x, y]: TFarmTilePair,
): IFarmTree {
  if (key !== randomTreeKey) {
    return { treeId: key, x, y };
  }

  const roll = pickAt({ x, y }, randomTreeSeed, randomTrees.length);

  return { treeId: randomTrees[roll], x, y, young: true };
}

const toYoungTree = (treeId: string, [x, y]: TFarmTilePair): IFarmTree => ({
  treeId,
  x,
  y,
  young: true,
});

export function decodeFarmTrees({
  randomTrees = [],
  trees: mapTrees,
  youngTrees = {},
}: IFarmMapData) {
  return [
    ...Object.entries(mapTrees).flatMap(([key, tiles = []]) =>
      tiles.map((tile) => toFarmTree(key, randomTrees, tile)),
    ),
    ...Object.entries(youngTrees).flatMap(([treeId, tiles = []]) =>
      tiles.map((tile) => toYoungTree(treeId, tile)),
    ),
  ].toSorted(byRowThenColumn);
}

export function decodeFarmGrass({ grass }: IFarmMapData) {
  return Object.entries(grass)
    .flatMap(([key, tiles = []]) =>
      isGrassType(key)
        ? tiles.map(([x, y]): IFarmGrass => ({ grass: key, x, y }))
        : [],
    )
    .toSorted(byRowThenColumn);
}
