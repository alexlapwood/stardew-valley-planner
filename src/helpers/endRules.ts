import { trees } from "../data/game/trees.json";
import { squareAround } from "./dragPlacement";
import { forEachTileInRegion } from "./farm";
import {
  blocksDoorOn,
  getStartDay,
  isBuilding,
  isFixedBushThing,
  isFloorThing,
  isGrassThing,
  type TPlanThing,
} from "./planThings";
import { thingsAt, type TTileIndex } from "./tileIndex";
import { canShareTile, isCutBy } from "./tileSharing";

// A wild tree seed has no spacing rule (Object.placementAction).
function getSpacing(
  tree: TTree,
): Pick<ITreePlacement, "spacingTrees" | "treeSpacing"> {
  return tree.type === "wildTree" ? {} : tree.placement;
}

export const largestTreeSpacing = Math.max(
  ...Object.values(trees).map((tree) => getSpacing(tree).treeSpacing ?? 0),
);

// The things that stop the player below the door and start before the order
// day end on that day, because the game needs the tile then. The game cannot
// cut a fixed bush, which refuses the later things, so only a thing of a plan
// from before that rule can be on it, and both show.
export function isEndedAtDoor(
  thing: TPlanThing,
  building: IPlannedBuilding,
  tile: IFarmTile,
) {
  return (
    !isFixedBushThing(thing) &&
    getStartDay(thing) < building.datePlaced &&
    blocksDoorOn(thing, tile, building.datePlaced)
  );
}

// A floor cannot go on a tile that a building takes the floors off, and new
// grass cannot go on a building of its start day, so a floor or grass that
// starts on the order day was there first, and the building takes it off
// (GameLocation.buildStructure).
function isEndedBy(earlier: TPlanThing, later: TPlanThing) {
  const start = getStartDay(earlier);
  const laterStart = getStartDay(later);

  return (
    laterStart > start ||
    (laterStart === start &&
      isBuilding(later) &&
      (isFloorThing(earlier) || isGrassThing(earlier)))
  );
}

// A building cuts the grass on all of its tiles, also on the tiles where
// later grass can go (tileSharing). A fixed bush never ends (isEndedAtDoor).
export function isEndedOnTile(
  earlier: TPlanThing,
  later: TPlanThing,
  tile: IFarmTile,
) {
  return (
    !isFixedBushThing(earlier) &&
    isEndedBy(earlier, later) &&
    (isCutBy(earlier, later) || !canShareTile(earlier, later, tile))
  );
}

// The game checks the space around a fruit tree when the tree is planted
// (FruitTree.IsTooCloseToAnotherTree), so the rule of the later tree counts.
export function isTooClose(tree: IPlantedTree, other: IPlantedTree) {
  const { spacingTrees, treeSpacing } = getSpacing(trees[other.treeId]);
  const kinds: readonly string[] = spacingTrees ?? [];

  return (
    treeSpacing !== undefined &&
    kinds.includes(trees[tree.treeId].type) &&
    Math.abs(tree.x - other.x) <= treeSpacing &&
    Math.abs(tree.y - other.y) <= treeSpacing
  );
}

export function forEachTreeNear(
  items: TTileIndex<TFarmItem>,
  tile: IFarmTile,
  callback: (tree: IPlantedTree) => void,
) {
  forEachTileInRegion(squareAround(tile, largestTreeSpacing), (x, y) => {
    thingsAt(items, { x, y }).forEach((farmItem) => {
      if (farmItem.type === "tree") {
        callback(farmItem);
      }
    });
  });
}
