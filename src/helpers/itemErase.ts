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
// shows. The things that it ended keep their ends (keptEnds).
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

// The erase preview runs for each frame, so the plan that it reads must not
// change: each changed tile gets a new list of its things. Each change reads
// the tile as the changes before it left it, because 2 things of 1 tile can
// change.
export function changeOnTiles<T extends TFarmItem>(
  farmItems: IFarmItems<T[]>,
  things: readonly TFarmItem[],
  change: (farmItem: T) => T[],
) {
  let changed: IFarmItems<T[]> | undefined;

  things.forEach((thing) => {
    const { x, y } = thing;
    const tileItems = (changed ?? farmItems)[y]?.[x];

    if (
      tileItems === undefined ||
      !tileItems.some((farmItem) => farmItem === thing)
    ) {
      return;
    }

    if (changed === undefined) {
      changed = { ...farmItems };
    }

    changed[y] = {
      ...changed[y],
      [x]: tileItems.flatMap((farmItem) =>
        farmItem === thing ? change(farmItem) : [farmItem],
      ),
    };
  });

  return changed ?? farmItems;
}

export function destroyEquipment(
  installedEquipmentList: readonly IInstalledEquipment[],
  dateToDestroyOn: number,
  daysOf: TFarmItemDays = getFarmItemDays,
) {
  return destroyOn(installedEquipmentList, dateToDestroyOn, daysOf);
}
