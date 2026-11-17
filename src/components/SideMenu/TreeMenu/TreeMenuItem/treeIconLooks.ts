import { trees } from "../../../../data/game/trees.json";
import { seasonNames } from "../../../../helpers/date";
import { type IIconLook, toIconLook } from "../../../../helpers/iconFit";
import { getTreeLooks } from "../../sideMenuItems";

export function getSeedLook(tree: TTree) {
  return toIconLook(
    "trees",
    tree.type === "wildTree" ? tree.sprites.seed : tree.sprites.sapling,
  );
}

// The looks of a row grow from 1 seed, so each look shows its full-grown tree
// in the season, or its stump in a season that it is a stump.
export function getGrownLook(tree: TTree, season: string) {
  if (tree.type !== "wildTree") {
    return toIconLook("trees", tree.sprites.sapling);
  }

  const sprites = tree.sprites.seasons[season];

  return toIconLook(
    "trees",
    sprites?.mature ?? sprites?.stump ?? tree.sprites.seed,
  );
}

export function getSeedLooks(rowKey: string): IIconLook[] {
  return getTreeLooks(rowKey).map((treeId) => getSeedLook(trees[treeId]));
}

export function getGrownLooks(rowKey: string): IIconLook[] {
  return getTreeLooks(rowKey).flatMap((treeId) =>
    seasonNames.map((season) => getGrownLook(trees[treeId], season)),
  );
}
