import { type IDaySpan, isOnDay } from "./daySpan";
import { isInSpot } from "./defaultBuildings";
import {
  getCropsAtLocation,
  getEquipmentAtLocation,
  getFarmItemDays,
} from "./farm";
import {
  canInstallAt,
  canPlantAt,
  type IPlacementDays,
} from "./placementRules";
import { getBuildingDays, getFootprint } from "./plannedBuildings";
import { findDoorBlockedBy, getStartDay, type TPlanThing } from "./planThings";
import { getNewThingDays, getShownPlan } from "./shownDays";
import { isInTheWayOf } from "./tileSharing";

export type TFarmItemDays = (farmItem: TFarmItem) => IDaySpan;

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

// An old thing that cannot share the tile with a new thing and shows on the
// start day of the new thing is in its way, so a click never ends a thing of
// the plan. currentItems are the things as they show.
export function findInTheWay(
  currentItems: ICurrentItems,
  farmItem: TFarmItem,
): TPlanThing | undefined {
  const { x, y } = farmItem;
  const tile = { x, y };
  const date = getStartDay(farmItem);
  const buildings = currentItems.currentBuildings ?? [];
  const isInTheWay = (old: TPlanThing, days: IDaySpan) =>
    isOnDay(days, date) && isInTheWayOf(old, farmItem, tile);

  return (
    [
      ...getCropsAtLocation(currentItems.currentCrops, x, y),
      ...getEquipmentAtLocation(currentItems.currentEquipment, x, y),
    ].find((old) => isInTheWay(old, getFarmItemDays(old))) ??
    buildings.find(
      (old) =>
        isInSpot(getFootprint(old), x, y) &&
        isInTheWay(old, getBuildingDays(old)),
    ) ??
    findDoorBlockedBy(buildings, farmItem, tile)
  );
}

// The days of a new thing end when a later thing that cannot share its tile
// starts (shownDays), so its tile needs to take it only on those days.
function checkNewItems<T extends TFarmItem>(
  newItems: readonly T[],
  plan: ICurrentItems,
  farmMap: IFarmMap,
  fitsTile: (newItem: T, days: IPlacementDays) => boolean,
) {
  const currentItems = getShownPlan(plan, farmMap);
  const placed: T[] = [];
  const refused: T[] = [];

  newItems.forEach((newItem) => {
    const days: IPlacementDays = {
      ...getNewThingDays(plan, newItem),
      buildings: currentItems.currentBuildings ?? [],
      cutBushes: currentItems.currentCutBushes,
    };
    const fits =
      findInTheWay(currentItems, newItem) === undefined &&
      fitsTile(newItem, days);

    (fits ? placed : refused).push(newItem);
  });

  return { placed, refused };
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
    ({ x, y }, days) => canPlantAt(farmMap, x, y, days),
  );

  return { plantableCrops: placed, unplantableCrops: refused };
}

export function checkEquipmentToInstall(
  equipmentToInstallList: readonly IInstalledEquipment[],
  plan: ICurrentItems,
  farmMap: IFarmMap,
) {
  const { placed, refused } = checkNewItems(
    equipmentToInstallList,
    plan,
    farmMap,
    (equipmentToInstall, days) =>
      canInstallAt(
        farmMap,
        equipmentToInstall,
        equipmentToInstall.x,
        equipmentToInstall.y,
        days,
      ),
  );

  return { installableEquipment: placed, notInstallableEquipment: refused };
}

// daysOf gives the days that each thing shows.
export function findCropToDestroy(
  plantedCrops: readonly TPlantedItem[],
  dateToDestroyOn: number,
  daysOf: TFarmItemDays = getFarmItemDays,
) {
  return plantedCrops.find((plantedCrop) =>
    isOnDay(daysOf(plantedCrop), dateToDestroyOn),
  );
}

export function findEquipmentToDestroy(
  installedEquipmentList: readonly IInstalledEquipment[],
  dateToDestroyOn: number,
  daysOf: TFarmItemDays = getFarmItemDays,
) {
  return installedEquipmentList.find((installedEquipment) =>
    isOnDay(daysOf(installedEquipment), dateToDestroyOn),
  );
}

// An erase on the first day of a thing takes it out of the plan, because a
// thing on the plan ends the things before it on its tile, also when it never
// shows.
function destroyOn<T extends TFarmItem>(
  farmItems: readonly T[],
  dateToDestroyOn: number,
  daysOf: TFarmItemDays,
): T[] {
  return farmItems.flatMap((farmItem) => {
    const days = daysOf(farmItem);

    if (!isOnDay(days, dateToDestroyOn)) {
      return [farmItem];
    }

    return dateToDestroyOn === days.firstDay
      ? []
      : [{ ...farmItem, dateDestroyed: dateToDestroyOn }];
  });
}

export function destroyCrops(
  plantedCrops: readonly TPlantedItem[],
  dateToDestroyOn: number,
  daysOf: TFarmItemDays = getFarmItemDays,
) {
  return destroyOn(plantedCrops, dateToDestroyOn, daysOf);
}

export function destroyEquipment(
  installedEquipmentList: readonly IInstalledEquipment[],
  dateToDestroyOn: number,
  daysOf: TFarmItemDays = getFarmItemDays,
) {
  return destroyOn(installedEquipmentList, dateToDestroyOn, daysOf);
}
