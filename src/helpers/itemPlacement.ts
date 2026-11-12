import { type IDaySpan, isOnDay } from "./daySpan";
import { isInSpot } from "./defaultBuildings";
import { getFarmItemDays } from "./farm";
import { getFarmItemsOn } from "./furniture";
import { findHolderOf } from "./holderFinds";
import {
  canInstallAt,
  canPlantAt,
  type IPlacementDays,
} from "./placementRules";
import { getBuildingDays, getFootprint } from "./plannedBuildings";
import {
  findDoorBlockedBy,
  getStartDay,
  getThingTiles,
  isHeldThing,
  type TPlanThing,
} from "./planThings";
import { getNewThingDays, getShownPlan } from "./shownDays";
import { isInTheWayOf } from "./tileSharing";

export interface ICurrentItems {
  currentBuildings?: readonly IPlannedBuilding[];
  currentCrops: IFarmCrops;
  currentCutBushes?: readonly ICutBush[];
  currentEquipment: IFarmEquipment;
  currentGreenhouseRepair?: IPlannedRepair;
  currentHouseColorPaints?: readonly IPlannedColorPaint[];
  currentHouseUpgrades?: readonly IPlannedHouseUpgrade[];
  currentPetBowlPaints?: readonly IPlannedPaint[];
}

type TTileRule<T> = (
  newItem: T,
  tile: IFarmTile,
  days: IPlacementDays,
) => boolean;

// An old thing that cannot share the tile with a new thing and shows on the
// start day of the new thing is in its way, so a click never ends a thing of
// the plan. currentItems are the things as they show.
function findInTheWayAt(
  currentItems: ICurrentItems,
  farmItem: TFarmItem,
  tile: IFarmTile,
): TPlanThing | undefined {
  const date = getStartDay(farmItem);
  const buildings = currentItems.currentBuildings ?? [];
  const isInTheWay = (old: TPlanThing, days: IDaySpan) =>
    isOnDay(days, date) && isInTheWayOf(old, farmItem, tile);

  return (
    getFarmItemsOn(currentItems, tile).find((old) =>
      isInTheWay(old, getFarmItemDays(old)),
    ) ??
    buildings.find(
      (old) =>
        isInSpot(getFootprint(old), tile.x, tile.y) &&
        isInTheWay(old, getBuildingDays(old)),
    ) ??
    findDoorBlockedBy(buildings, farmItem, tile)
  );
}

export function findInTheWay(currentItems: ICurrentItems, farmItem: TFarmItem) {
  for (const tile of getThingTiles(farmItem)) {
    const old = findInTheWayAt(currentItems, farmItem, tile);

    if (old !== undefined) {
      return old;
    }
  }

  return undefined;
}

interface ITileFit {
  fits: boolean;
  tile: IFarmTile;
}

// The days of a new thing end when a later thing that cannot share its tiles
// starts (shownDays), so its tiles need to take it only on those days.
// currentItems are the things as they show.
function fitNewItem<T extends TFarmItem>(
  newItem: T,
  plan: ICurrentItems,
  currentItems: ICurrentItems,
  fitsTile: TTileRule<T>,
): ITileFit[] {
  const days: IPlacementDays = {
    ...getNewThingDays(plan, newItem),
    buildings: currentItems.currentBuildings ?? [],
    cutBushes: currentItems.currentCutBushes,
  };

  return getThingTiles(newItem).map((tile) => ({
    fits:
      findInTheWayAt(currentItems, newItem, tile) === undefined &&
      fitsTile(newItem, tile, days),
    tile,
  }));
}

// A new thing goes down only when each tile of its box takes it.
function checkNewItems<T extends TFarmItem>(
  newItems: readonly T[],
  plan: ICurrentItems,
  farmMap: IFarmMap,
  fitsTile: TTileRule<T>,
) {
  const currentItems = getShownPlan(plan, farmMap);
  const placed: T[] = [];
  const refused: T[] = [];

  newItems.forEach((newItem) => {
    const tiles = fitNewItem(newItem, plan, currentItems, fitsTile);

    (tiles.every(({ fits }) => fits) ? placed : refused).push(newItem);
  });

  return { placed, refused };
}

// A held thing needs only its holder on its start day, because it ends when
// its holder goes. currentItems are the things as they show.
export function fitEquipment(
  equipmentToInstall: IInstalledEquipment,
  plan: ICurrentItems,
  currentItems: ICurrentItems,
  farmMap: IFarmMap,
) {
  return fitNewItem(
    equipmentToInstall,
    plan,
    currentItems,
    (newItem, { x, y }, days) =>
      isHeldThing(newItem)
        ? findHolderOf(
            currentItems.currentEquipment,
            newItem,
            newItem.dateInstalled,
          ) !== undefined
        : canInstallAt(farmMap, newItem, x, y, days),
  );
}

export function checkCropsToPlant(
  cropsToPlant: readonly IPlantedCrop[],
  plan: ICurrentItems,
  farmMap: IFarmMap,
) {
  const { placed, refused } = checkNewItems(
    cropsToPlant,
    plan,
    farmMap,
    (_, { x, y }, days) => canPlantAt(farmMap, x, y, days),
  );

  return { plantableCrops: placed, unplantableCrops: refused };
}
