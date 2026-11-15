import { getSeasonName } from "./date";
import { isFlippedAt } from "./tileHash";
import type { ITreeLook } from "./tree";

const wildTreeFlipSeed = 0x2545f491;

// The game flips each wild tree at random when it makes the tree (SV › Tree),
// and all of its parts flip with it.
export function isWildTreeFlipped(tile: IFarmTile) {
  return isFlippedAt(tile, wildTreeFlipSeed);
}

// Every wild tree in the export has sprites for all 4 seasons, so this only
// keeps a tree on the map if a later export leaves a season out.
function getSeasonSprites(tree: IWildTree, season: string) {
  return tree.sprites.seasons[season] ?? Object.values(tree.sprites.seasons)[0];
}

export function isWildTreeStumpOn(tree: IWildTree, date: number) {
  return getSeasonSprites(tree, getSeasonName(date))?.mature === undefined;
}

type TWildTreeSprites = Pick<ITreeLook, "shadow" | "sprite">;

// A small tree is the bush of stage 4. A full-grown tree that is a stump in
// the season shows only its stump, with no shadow (SV › Tree.draw).
function getWildTreeSprites(
  tree: IWildTree,
  isGrown: boolean,
  season: string,
): TWildTreeSprites | undefined {
  const seasonSprites = getSeasonSprites(tree, season);
  const { matureOffset, shadowOffset, smallOffset, stumpOffset } = tree.sprites;

  if (seasonSprites === undefined) {
    return undefined;
  }

  const { mature, shadow, small, stump } = seasonSprites;

  if (!isGrown) {
    return { sprite: { offset: smallOffset, rect: small } };
  }

  if (mature === undefined) {
    return stump === undefined
      ? undefined
      : { sprite: { offset: stumpOffset, rect: stump } };
  }

  return {
    sprite: { offset: matureOffset, rect: mature },
    ...(shadow === undefined
      ? {}
      : { shadow: { offset: shadowOffset, rect: shadow } }),
  };
}

// A wild tree has no fruit, and isMature is whether it is full-grown.
export function getWildTreeLook(
  plantedTree: IPlantedTree,
  tree: IWildTree,
  isGrown: boolean,
  date: number,
): ITreeLook | undefined {
  const sprites = getWildTreeSprites(tree, isGrown, getSeasonName(date));

  return sprites === undefined
    ? undefined
    : {
        ...sprites,
        flipped: isWildTreeFlipped(plantedTree),
        fruit: [],
        isMature: isGrown,
      };
}
