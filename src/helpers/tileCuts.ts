import { getBushTiles } from "./bushes";
import {
  forEachTreeNear,
  isEndedAtDoor,
  isEndedOnTile,
  isTooClose,
} from "./endRules";
import { forEachFarmItem } from "./farm";
import { getDoorTile, getFootprintTiles } from "./plannedBuildings";
import { getStartDay, getThingTiles, type TPlanThing } from "./planThings";
import { addTo, thingsAt, type TTileIndex } from "./tileIndex";

// The first day of each thing that a later thing on its tiles ends.
export type TCuts<T> = Map<T, number>;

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

function cutAt<T>(cuts: TCuts<T>, thing: T, day: number) {
  const cut = cuts.get(thing);

  if (cut === undefined || day < cut) {
    cuts.set(thing, day);
  }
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
