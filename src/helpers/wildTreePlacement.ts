import { createPatternGap } from "./dragGap";
import type { IDragGap } from "./dragPlacement";
import { getWildTreeGrowth } from "./wildTreeGrowth";

const wildTreePattern = { across: 2, down: 2, shift: 0 };

// A wild tree beside a full-grown wild tree stays small. A drag from a tile
// where the tree grows draws a group of full-grown trees, so its trees keep 1
// empty tile between them, and between them and the full-grown trees of the
// plan. A tile beside a full-grown tree of the plan holds its place in the
// pattern, as a tile that an old thing keeps empty does (dragGap), so the
// trees of the drag stay in line with the press tile. A drag from a tile
// where the tree stays small fills the gaps between the full-grown trees, so
// it has no gap, and its trees grow as the trees before them let them
// (wildTreeGrowth).
export function getWildTreeGap(
  farmMap: IFarmMap,
  shownCrops: IFarmCrops,
  pressTree: IPlantedTree,
): IDragGap<IPlantedTree> | undefined {
  const growth = getWildTreeGrowth(farmMap, shownCrops);
  const isBesideGrownTree = (wildTree: IPlantedTree) =>
    growth.findGrownAround(wildTree, wildTree.datePlanted).length > 0;

  if (isBesideGrownTree(pressTree)) {
    return undefined;
  }

  const patternGap = createPatternGap(wildTreePattern);

  return {
    add: patternGap.add,
    keeps: (treeToPlant, placedInDrag) => {
      if (!patternGap.keeps(treeToPlant, placedInDrag)) {
        return false;
      }

      if (isBesideGrownTree(treeToPlant)) {
        patternGap.add?.(treeToPlant);

        return false;
      }

      return true;
    },
  };
}
