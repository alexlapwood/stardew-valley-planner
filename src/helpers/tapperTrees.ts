import { trees } from "../data/game/trees.json";
import { getTreeGrowthOn } from "./tree";
import { getTreeSchedule, type IGrowthPlan } from "./treeGrowth";
import { isWildTreeStumpOn } from "./wildTreeLook";

// The game puts a tapper only on a full-grown tree that is not a stump
// (SV › Object.placementAction). A tapper that is on a mushroom tree before
// the tree is a stump in winter stays on it (SV › Tree.dayUpdate).
export function canTapOn(
  plan: IGrowthPlan,
  plantedTree: IPlantedTree,
  date: number,
) {
  const tree = trees[plantedTree.treeId];

  return (
    tree.type === "wildTree" &&
    getTreeGrowthOn(getTreeSchedule(plan, plantedTree), date).isMature &&
    !isWildTreeStumpOn(tree, date)
  );
}
