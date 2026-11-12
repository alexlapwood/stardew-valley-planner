import { type IDaySpan, isOnDay } from "./daySpan";
import { getFarmItemDays } from "./farm";

export type TFarmItemDays = (farmItem: TFarmItem) => IDaySpan;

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
