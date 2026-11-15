import { trees } from "../data/game/trees.json";

export function fruitTree(treeId: string): IFruitTree {
  const tree = trees[treeId];

  if (tree.type === "wildTree") {
    throw new Error(`${treeId} is a wild tree.`);
  }

  return tree;
}

export function wildTree(treeId: string): IWildTree {
  const tree = trees[treeId];

  if (tree.type !== "wildTree") {
    throw new Error(`${treeId} is not a wild tree.`);
  }

  return tree;
}
