import { trees } from "../data/game/trees.json";
import { type IDaySpan, isOnDay } from "./daySpan";
import {
  getDragTiles,
  type IDragGap,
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
import {
  canPlantSaplingAt,
  canPlantWildTreeAt,
  type IPlacementDays,
} from "./placementRules";
import { getNewThingDays, getShownPlan } from "./shownDays";
import { createTappedTreeCheck } from "./tappedTrees";
import { getGrowthBlockersOn } from "./treeGrowth";
import { getWildTreeGrowth, orderNewWildTrees } from "./wildTreeGrowth";
import { getWildTreeGap } from "./wildTreePlacement";

// currentItems are the things as they show, and days are the days that the
// tree shows once it goes down.
interface ITreeCheck {
  currentItems: ICurrentItems;
  days: IDaySpan;
  farmMap: IFarmMap;
  placedInDrag: IPlacedInDrag<IPlantedTree>;
  tree: TTree;
  treeToPlant: IPlantedTree;
}

type TTreeRule = (check: ITreeCheck) => boolean;

const getPlacementDays = ({
  currentItems,
  days,
}: ITreeCheck): IPlacementDays => ({
  ...days,
  buildings: currentItems.currentBuildings ?? [],
});

function isTileFree({ currentItems, treeToPlant }: ITreeCheck) {
  return findInTheWay(currentItems, treeToPlant) === undefined;
}

function canPlantTreeAt(check: ITreeCheck) {
  const { farmMap, tree, treeToPlant } = check;
  const canPlantAt =
    tree.type === "wildTree" ? canPlantWildTreeAt : canPlantSaplingAt;

  return canPlantAt(
    farmMap,
    treeToPlant.x,
    treeToPlant.y,
    getPlacementDays(check),
  );
}

// The game checks the space when the tree is planted, so only the trees that
// are there on the planting day are in the way. A later tree that is too close
// ends this one (endRules). A wild tree seed has no spacing rule, but a wild
// tree is in the space of a fruit tree.
function hasTreeSpacing({
  currentItems,
  placedInDrag,
  tree,
  treeToPlant,
}: Omit<ITreeCheck, "days" | "farmMap">) {
  if (tree.type === "wildTree") {
    return true;
  }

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
// of a drag keeps the spacing as a rule. A drag of wild trees has a gap of its
// own, or none (wildTreePlacement).
function getTreeGap(
  [first]: readonly IPlantedTree[],
  currentItems: ICurrentItems,
  farmMap: IFarmMap,
): IDragGap<IPlantedTree> | undefined {
  if (first !== undefined && trees[first.treeId].type === "wildTree") {
    return getWildTreeGap(farmMap, currentItems.currentCrops, first);
  }

  return {
    keeps: (treeToPlant, placedInDrag) =>
      hasTreeSpacing({
        currentItems,
        placedInDrag,
        tree: trees[treeToPlant.treeId],
        treeToPlant,
      }),
  };
}

function toShownTree(
  plantedTree: IPlantedTree,
  { lastDay }: IDaySpan,
): IPlantedTree {
  return lastDay === undefined
    ? plantedTree
    : { ...plantedTree, dateDestroyed: lastDay + 1 };
}

type TTappedTreeCheck = ReturnType<typeof createTappedTreeCheck>;

// A tree of the drag grows or stays small with the trees of the drag before
// it, so the tapped trees need all of them. A tree that a later thing ends
// changes no growth after its end. shownTrees are the placed trees as they
// show.
function placeTrees(
  treesToPlant: readonly IPlantedTree[],
  mapPlan: ICurrentItems & { farmMap: IFarmMap },
  keepsTappedTrees: TTappedTreeCheck,
) {
  const { farmMap } = mapPlan;
  const currentItems = getShownPlan(mapPlan);
  const shownTrees: IPlantedTree[] = [];
  const dragged = placeAlongDrag(treesToPlant, {
    canPlace: (treeToPlant, placedInDrag) => {
      const days = getNewThingDays(mapPlan, treeToPlant);
      const check: ITreeCheck = {
        currentItems,
        days,
        farmMap,
        placedInDrag,
        tree: trees[treeToPlant.treeId],
        treeToPlant,
      };
      const shownTree = toShownTree(treeToPlant, days);
      const canPlace =
        treeRules.every((rule) => rule(check)) &&
        keepsTappedTrees([...shownTrees, shownTree]);

      if (canPlace) {
        shownTrees.push(shownTree);
      }

      return canPlace;
    },
    gap: getTreeGap(treesToPlant, currentItems, farmMap),
  });

  return { ...dragged, shownTrees };
}

const keepsAll: TTappedTreeCheck = () => true;

// A growth check of all the trees costs as much as a check of 1 tree, and
// most drags keep every tapped tree full-grown, so each tree gets its own
// check only when the whole drag does not.
export function checkTreesToPlant(
  treesToPlant: readonly IPlantedTree[],
  plan: ICurrentItems,
  farmMap: IFarmMap,
) {
  const mapPlan = { ...plan, farmMap };
  const keepsTappedTrees = createTappedTreeCheck(mapPlan);
  const unchecked = placeTrees(treesToPlant, mapPlan, keepsAll);
  const { placed, refused, skipped } = keepsTappedTrees(unchecked.shownTrees)
    ? unchecked
    : placeTrees(treesToPlant, mapPlan, keepsTappedTrees);

  return {
    plantableTrees: orderNewWildTrees(plan.currentCrops, placed),
    skippedTrees: skipped,
    unplantableTrees: refused,
  };
}

function addTiles(tiles: Map<string, IFarmTile>, more: readonly IFarmTile[]) {
  more.forEach(({ x, y }) => {
    tiles.set(`${x},${y}`, { x, y });
  });
}

interface IGrowthCheck {
  blockers: readonly IFarmTile[];
  grows: boolean;
}

// A wild tree in hand grows with the other trees in hand, as they are once
// placed, so that its tile agrees with the sprite in hand. A wild tree on a
// tile that stops growth stays small with no blocker (wildTreeGrowth).
function createGrowthCheck(
  plantableTrees: readonly IPlantedTree[],
  currentItems: ICurrentItems,
  farmMap: IFarmMap,
) {
  const plan = { ...currentItems, farmMap };
  const wildTreeGrowth = getWildTreeGrowth(
    farmMap,
    getShownPlan(plan).currentCrops,
    plantableTrees,
  );

  return (plantableTree: IPlantedTree): IGrowthCheck => {
    const day = plantableTree.datePlanted;

    if (trees[plantableTree.treeId].type !== "wildTree") {
      const blockers = getGrowthBlockersOn(plan, plantableTree, day);

      return { blockers, grows: blockers.length === 0 };
    }

    const grows = wildTreeGrowth.isGrownOn(plantableTree, day);

    return {
      blockers: grows ? [] : wildTreeGrowth.findGrownAround(plantableTree, day),
      grows,
    };
  };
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
  const checkGrowth = createGrowthCheck(plantableTrees, currentItems, farmMap);
  const freeTrees: IPlantedTree[] = [];
  const blockedTrees: IPlantedTree[] = [];
  const blockerTiles = new Map<string, IFarmTile>();

  plantableTrees.forEach((plantableTree) => {
    const { blockers, grows } = checkGrowth(plantableTree);

    if (grows) {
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
