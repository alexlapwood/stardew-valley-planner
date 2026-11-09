import { trees } from "../data/game/trees.json";
import { keepsFloorAt, takesItemsAt } from "./buildingTileRules";
import { getBushTiles } from "./bushes";
import { squareAround } from "./dragPlacement";
import { forEachFarmItem, forEachTileInRegion } from "./farm";
import { getDoorTile, getFootprintTiles } from "./plannedBuildings";
import {
  blocksDoorOn,
  getStartDay,
  getThingTiles,
  isBuilding,
  isFloorThing,
  type TPlanThing,
} from "./planThings";

// The first day of each thing that a later thing on its tiles ends.
export type TCuts<T> = Map<T, number>;

interface ITileThings<T> {
  things: T[];
  tile: IFarmTile;
}

type TTileIndex<T> = Map<string, ITileThings<T>>;

export interface IItemCuts {
  cuts: TCuts<TPlanThing>;
  items: TTileIndex<TFarmItem>;
}

// cuts are the cuts that the buildings make or take, and itemCuts the cuts
// between the crops, the trees and the items.
export interface IBuildingCuts {
  buildings: TTileIndex<IPlannedBuilding>;
  cuts: TCuts<TPlanThing>;
  doors: TTileIndex<IPlannedBuilding>;
  itemCuts: IItemCuts;
}

const tileKey = ({ x, y }: IFarmTile) => `${x},${y}`;

const largestTreeSpacing = Math.max(
  ...Object.values(trees).map(({ placement }) => placement.treeSpacing ?? 0),
);

function addTo<T>(index: TTileIndex<T>, { x, y }: IFarmTile, thing: T) {
  const entry = index.get(tileKey({ x, y }));

  if (entry === undefined) {
    index.set(tileKey({ x, y }), { things: [thing], tile: { x, y } });
  } else {
    entry.things.push(thing);
  }
}

function thingsAt<T>(index: TTileIndex<T>, tile: IFarmTile): readonly T[] {
  return index.get(tileKey(tile))?.things ?? [];
}

function takesItemOn(building: TPlanThing, item: TPlanThing, tile: IFarmTile) {
  return (
    isBuilding(building) &&
    !isBuilding(item) &&
    item.type === "equipment" &&
    takesItemsAt(building, tile)
  );
}

// A floor stays under an item, and under a building whose tile rules keep the
// floor on the tile, which the Well does not. An item or a piece of furniture
// stays on a tile of a building that takes items. Nothing else shares a tile.
export function canShareTile(a: TPlanThing, b: TPlanThing, tile: IFarmTile) {
  if (isFloorThing(a) && isFloorThing(b)) {
    return false;
  }

  if (isFloorThing(a) || isFloorThing(b)) {
    const other = isFloorThing(a) ? b : a;

    return isBuilding(other)
      ? keepsFloorAt(other, tile)
      : other.type === "equipment";
  }

  return takesItemOn(a, b, tile) || takesItemOn(b, a, tile);
}

// A building takes the floors off the tiles where it keeps none
// (GameLocation.buildStructure), so they are not in its way.
export function isInTheWayOf(
  old: TPlanThing,
  thing: TPlanThing,
  tile: IFarmTile,
) {
  return (
    !canShareTile(old, thing, tile) && !(isFloorThing(old) && isBuilding(thing))
  );
}

// The things that stop the player below the door and start before the order
// day end on that day, because the game needs the tile then.
function isEndedAtDoor(
  thing: TPlanThing,
  building: IPlannedBuilding,
  tile: IFarmTile,
) {
  return (
    getStartDay(thing) < building.datePlaced &&
    blocksDoorOn(thing, tile, building.datePlaced)
  );
}

function cutAt<T>(cuts: TCuts<T>, thing: T, day: number) {
  const cut = cuts.get(thing);

  if (cut === undefined || day < cut) {
    cuts.set(thing, day);
  }
}

// A floor cannot go on a tile that a building takes the floors off, so a
// floor that starts on the order day was there first, and the building takes
// it off (GameLocation.buildStructure).
function isEndedBy(earlier: TPlanThing, later: TPlanThing) {
  const start = getStartDay(earlier);
  const laterStart = getStartDay(later);

  return (
    laterStart > start ||
    (laterStart === start && isBuilding(later) && isFloorThing(earlier))
  );
}

function isEndedOnTile(
  earlier: TPlanThing,
  later: TPlanThing,
  tile: IFarmTile,
) {
  return isEndedBy(earlier, later) && !canShareTile(earlier, later, tile);
}

// The game checks the space around a fruit tree when the tree is planted
// (FruitTree.IsTooCloseToAnotherTree), so the rule of the later tree counts.
function isTooClose(tree: IPlantedTree, other: IPlantedTree) {
  const { spacingTrees, treeSpacing } = trees[other.treeId].placement;
  const kinds: readonly string[] = spacingTrees ?? [];

  return (
    treeSpacing !== undefined &&
    kinds.includes(trees[tree.treeId].type) &&
    Math.abs(tree.x - other.x) <= treeSpacing &&
    Math.abs(tree.y - other.y) <= treeSpacing
  );
}

function forEachTreeNear(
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

export function findItemCuts(
  crops: IFarmCrops,
  equipment: IFarmEquipment,
): IItemCuts {
  const cuts: TCuts<TPlanThing> = new Map();
  const items: TTileIndex<TFarmItem> = new Map();
  const add = (farmItem: TFarmItem) => {
    getThingTiles(farmItem).forEach((tile) => {
      addTo(items, tile, farmItem);
    });
  };

  forEachFarmItem<TFarmItem>(crops, add);
  forEachFarmItem<TFarmItem>(equipment, add);
  items.forEach(({ things, tile }) => {
    things.forEach((earlier) => {
      things.forEach((later) => {
        if (isEndedOnTile(earlier, later, tile)) {
          cutAt(cuts, earlier, getStartDay(later));
        }
      });

      if (earlier.type === "tree") {
        forEachTreeNear(items, tile, (later) => {
          if (
            later.datePlanted > earlier.datePlanted &&
            isTooClose(earlier, later)
          ) {
            cutAt(cuts, earlier, later.datePlanted);
          }
        });
      }
    });
  });

  return { cuts, items };
}

function cutAtDoor(
  { buildings, cuts, itemCuts }: IBuildingCuts,
  building: IPlannedBuilding,
  tile: IFarmTile,
) {
  [...thingsAt(itemCuts.items, tile), ...thingsAt(buildings, tile)].forEach(
    (thing) => {
      if (isEndedAtDoor(thing, building, tile)) {
        cutAt(cuts, thing, building.datePlaced);
      }
    },
  );
}

export function findBuildingCuts(
  itemCuts: IItemCuts,
  plannedBuildings: readonly IPlannedBuilding[],
): IBuildingCuts {
  const found: IBuildingCuts = {
    buildings: new Map(),
    cuts: new Map(),
    doors: new Map(),
    itemCuts,
  };
  const { buildings, cuts, doors } = found;

  plannedBuildings.forEach((plannedBuilding) => {
    const doorTile = getDoorTile(plannedBuilding);

    getFootprintTiles(plannedBuilding).forEach((tile) => {
      addTo(buildings, tile, plannedBuilding);
    });

    if (doorTile !== undefined) {
      addTo(doors, doorTile, plannedBuilding);
    }
  });
  buildings.forEach(({ things, tile }) => {
    const here = [...things, ...thingsAt(itemCuts.items, tile)];

    here.forEach((earlier) => {
      here.forEach((later) => {
        if (isEndedOnTile(earlier, later, tile)) {
          cutAt(cuts, earlier, getStartDay(later));
        }
      });
    });
  });
  doors.forEach(({ things, tile }) => {
    things.forEach((building) => {
      cutAtDoor(found, building, tile);
    });
  });

  return found;
}

export function getCut({ cuts, itemCuts }: IBuildingCuts, thing: TPlanThing) {
  const itemCut = itemCuts.cuts.get(thing);
  const buildingCut = cuts.get(thing);

  if (itemCut === undefined || buildingCut === undefined) {
    return itemCut ?? buildingCut;
  }

  return Math.min(itemCut, buildingCut);
}

// A later thing that ends a thing which is not in the plan yet, on the start
// day of the later thing. tile is the tile of the new thing that the later
// thing needs, also for a later tree that is too close.
export interface IEndCause {
  day: number;
  reason: "door" | "spacing" | "tile";
  thing: TPlanThing;
  tile: IFarmTile;
}

// The causes of the cuts that findItemCuts and findBuildingCuts give a thing
// that is not in the plan yet.
export function findNewThingCauses(
  { buildings, doors, itemCuts }: IBuildingCuts,
  thing: TPlanThing,
) {
  const causes: IEndCause[] = [];

  getThingTiles(thing).forEach((tile) => {
    [...thingsAt(itemCuts.items, tile), ...thingsAt(buildings, tile)].forEach(
      (later) => {
        if (isEndedOnTile(thing, later, tile)) {
          causes.push({
            day: getStartDay(later),
            reason: "tile",
            thing: later,
            tile,
          });
        }
      },
    );
    thingsAt(doors, tile).forEach((building) => {
      if (isEndedAtDoor(thing, building, tile)) {
        causes.push({
          day: building.datePlaced,
          reason: "door",
          thing: building,
          tile,
        });
      }
    });
  });

  if (!isBuilding(thing) && thing.type === "tree") {
    forEachTreeNear(itemCuts.items, thing, (later) => {
      if (later.datePlanted > thing.datePlanted && isTooClose(thing, later)) {
        causes.push({
          day: later.datePlanted,
          reason: "spacing",
          thing: later,
          tile: { x: thing.x, y: thing.y },
        });
      }
    });
  }

  return causes;
}

export function getFirstCutDay(causes: readonly IEndCause[]) {
  return causes.length === 0
    ? undefined
    : Math.min(...causes.map(({ day }) => day));
}

// The game cannot take away a bush that is not destroyable
// (Bush.isDestroyable), so only the other bushes end when a thing starts on
// their tiles. A building needs the tile below its door too, because the
// player cannot walk through a bush (Bush.isPassable).
export function findBushCuts(
  { buildings, doors, itemCuts }: IBuildingCuts,
  bushes: readonly IFarmBush[],
) {
  const cuts: TCuts<IFarmBush> = new Map();

  bushes
    .filter(({ destroyable }) => destroyable)
    .forEach((bush) => {
      getBushTiles(bush).forEach((tile) => {
        [
          ...thingsAt(itemCuts.items, tile),
          ...thingsAt(buildings, tile),
          ...thingsAt(doors, tile),
        ].forEach((thing) => {
          cutAt(cuts, bush, getStartDay(thing));
        });
      });
    });

  return cuts;
}
