import { trees } from "../data/game/trees.json";
import { type IDaySpan, isOnDay } from "./daySpan";
import {
  getDragTiles,
  type IDragRegion,
  type IPlacedInDrag,
  placeAlongDrag,
  squareAround,
} from "./dragPlacement";
import {
  forEachTileInRegion,
  getCropsAtLocation,
  getFarmItemDays,
} from "./farm";
import { findInTheWay, type ICurrentItems } from "./itemPlacement";
import { canPlantSaplingAt } from "./placementRules";
import { getNewThingDays, getShownPlan } from "./shownDays";
import { getGrowthBlockersOn } from "./treeGrowth";

// currentItems are the things as they show, and days are the days that the
// tree shows once it goes down.
interface ITreeCheck {
  currentItems: ICurrentItems;
  days: IDaySpan;
  farmMap: IFarmMap;
  placedInDrag: IPlacedInDrag<IPlantedTree>;
  tree: ITree;
  treeToPlant: IPlantedTree;
}

type TTreeRule = (check: ITreeCheck) => boolean;

function isTileFree({ currentItems, treeToPlant }: ITreeCheck) {
  return findInTheWay(currentItems, treeToPlant) === undefined;
}

function canPlantTreeAt({
  currentItems,
  days,
  farmMap,
  treeToPlant,
}: ITreeCheck) {
  return canPlantSaplingAt(farmMap, treeToPlant.x, treeToPlant.y, {
    ...days,
    buildings: currentItems.currentBuildings ?? [],
    cutBushes: currentItems.currentCutBushes,
  });
}

// The game checks the space when the tree is planted, so only the trees that
// are there on the planting day are in the way. A later tree that is too close
// ends this one (endRules).
function hasTreeSpacing({
  currentItems,
  placedInDrag,
  tree,
  treeToPlant,
}: Omit<ITreeCheck, "days" | "farmMap">) {
  const { spacingTrees, treeSpacing } = tree.placement;

  if (spacingTrees === undefined || treeSpacing === undefined) {
    return true;
  }

  const spacingKinds: readonly string[] = spacingTrees;
  const nearbyItems: TPlantedItem[] = [];

  forEachTileInRegion(squareAround(treeToPlant, treeSpacing), (x, y) => {
    const placedTree = placedInDrag.at(x, y);

    nearbyItems.push(...getCropsAtLocation(currentItems.currentCrops, x, y));

    if (placedTree !== undefined) {
      nearbyItems.push(placedTree);
    }
  });

  return !nearbyItems.some(
    (plantedItem) =>
      plantedItem.type === "tree" &&
      spacingKinds.includes(trees[plantedItem.treeId].type) &&
      isOnDay(getFarmItemDays(plantedItem), treeToPlant.datePlanted),
  );
}

const treeRules: readonly TTreeRule[] = [
  isTileFree,
  canPlantTreeAt,
  hasTreeSpacing,
];

export function treesForRegion(
  treeId: string,
  highlightedRegion: IDragRegion,
  date: number,
) {
  return getDragTiles(highlightedRegion).map(({ x, y }): IPlantedTree => ({
    datePlanted: date,
    treeId,
    type: "tree",
    x,
    y,
  }));
}

// The tree spacing is the gap of a drag, so a tree that is too close to a
// tree of the drag or of the plan is skipped, and not refused. The first tree
// of a drag keeps the spacing as a rule.
export function checkTreesToPlant(
  treesToPlant: readonly IPlantedTree[],
  plan: ICurrentItems,
  farmMap: IFarmMap,
) {
  const currentItems = getShownPlan(plan, farmMap);
  const { placed, refused, skipped } = placeAlongDrag(treesToPlant, {
    canPlace: (treeToPlant, placedInDrag) => {
      const check: ITreeCheck = {
        currentItems,
        days: getNewThingDays(plan, treeToPlant),
        farmMap,
        placedInDrag,
        tree: trees[treeToPlant.treeId],
        treeToPlant,
      };

      return treeRules.every((rule) => rule(check));
    },
    gap: {
      keeps: (treeToPlant, placedInDrag) =>
        hasTreeSpacing({
          currentItems,
          placedInDrag,
          tree: trees[treeToPlant.treeId],
          treeToPlant,
        }),
    },
  });

  return {
    plantableTrees: placed,
    skippedTrees: skipped,
    unplantableTrees: refused,
  };
}

function addTiles(tiles: Map<string, IFarmTile>, more: readonly IFarmTile[]) {
  more.forEach(({ x, y }) => {
    tiles.set(`${x},${y}`, { x, y });
  });
}

// A tree with a growth blocker beside it on the planting day still goes down,
// because the plan can take the blocker away later.
export function previewTreesToPlant(
  treesToPlant: readonly IPlantedTree[],
  currentItems: ICurrentItems,
  farmMap: IFarmMap,
) {
  const { plantableTrees, skippedTrees, unplantableTrees } = checkTreesToPlant(
    treesToPlant,
    currentItems,
    farmMap,
  );
  const plan = { ...currentItems, farmMap };
  const freeTrees: IPlantedTree[] = [];
  const blockedTrees: IPlantedTree[] = [];
  const blockerTiles = new Map<string, IFarmTile>();

  plantableTrees.forEach((plantableTree) => {
    const blockers = getGrowthBlockersOn(
      plan,
      plantableTree,
      plantableTree.datePlanted,
    );

    if (blockers.length === 0) {
      freeTrees.push(plantableTree);
    } else {
      blockedTrees.push(plantableTree);
      addTiles(blockerTiles, blockers);
    }
  });

  return {
    blockedTrees,
    blockerTiles: [...blockerTiles.values()],
    freeTrees,
    skippedTrees,
    unplantableTrees,
  };
}
