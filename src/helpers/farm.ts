import { crops } from "../data/game/crops.json";
import { getBushesLastDay } from "./bushes";
import { getCropsLastDay } from "./crop";
import type { IDaySpan } from "./daySpan";
import { getGiantCropsLastDay } from "./giantCrops";
import { isFenceItem, isFloorItem } from "./items";
import { getTreesLastDay } from "./tree";

export function forEachTileInRegion(
  highlightedRegion: { x1: number; x2: number; y1: number; y2: number },
  cb: (x: number, y: number) => void,
) {
  const x1 = Math.min(highlightedRegion.x1, highlightedRegion.x2);
  const x2 = Math.max(highlightedRegion.x1, highlightedRegion.x2);
  const y1 = Math.min(highlightedRegion.y1, highlightedRegion.y2);
  const y2 = Math.max(highlightedRegion.y1, highlightedRegion.y2);

  if (isNaN(x1) || isNaN(x2) || isNaN(y1) || isNaN(y2)) {
    return;
  }

  for (let y = y1; y <= y2; y += 1) {
    for (let x = x1; x <= x2; x += 1) {
      cb(x, y);
    }
  }
}

export function forEachFarmItem<T>(
  farmItems: IFarmItems<T[]>,
  callback: (farmItem: T) => void,
) {
  Object.keys(farmItems)
    .toSorted((a, b) => Number(a) - Number(b))
    .forEach((yKey) => {
      if (farmItems[yKey] !== undefined) {
        Object.keys(farmItems[yKey]).forEach((xKey) => {
          farmItems[yKey][xKey].forEach((farmItem: T) => {
            callback(farmItem);
          });
        });
      }
    });
}

export function isCropHereToday(plantedCrop: IPlantedCrop, date: number) {
  const plantedCropDetails = crops[plantedCrop.cropId];

  const cropsLastDay = getCropsLastDay(plantedCrop, plantedCropDetails);
  if (
    cropsLastDay === undefined ||
    date < plantedCrop.datePlanted ||
    date > cropsLastDay
  ) {
    return false;
  }

  return true;
}

export function getPlantedLastDay(plantedItem: TPlantedItem) {
  if (plantedItem.type === "tree") {
    return getTreesLastDay(plantedItem);
  }

  if (plantedItem.type === "bush") {
    return getBushesLastDay(plantedItem);
  }

  return plantedItem.type === "giantCrop"
    ? getGiantCropsLastDay(plantedItem)
    : getCropsLastDay(plantedItem, crops[plantedItem.cropId]);
}

export function getFarmItemDays(farmItem: TFarmItem): IDaySpan {
  if (farmItem.type === "equipment") {
    return {
      firstDay: farmItem.dateInstalled,
      lastDay:
        farmItem.dateDestroyed === undefined
          ? undefined
          : farmItem.dateDestroyed - 1,
    };
  }

  return {
    firstDay: farmItem.datePlanted,
    lastDay: getPlantedLastDay(farmItem),
  };
}

export function isEquipmentHereToday(
  installedEquipment: IInstalledEquipment,
  date: number,
) {
  if (
    date < installedEquipment.dateInstalled ||
    (installedEquipment.dateDestroyed !== undefined &&
      date > installedEquipment.dateDestroyed - 1)
  ) {
    return false;
  }

  return true;
}

export function getCropsAtLocation(
  currentCrops: IFarmCrops,
  x: number,
  y: number,
) {
  if (currentCrops[y] !== undefined && currentCrops[y][x] !== undefined) {
    return currentCrops[y][x];
  }

  return [] as TPlantedItem[];
}

export function getEquipmentAtLocation(
  currentEquipment: IFarmEquipment,
  x: number,
  y: number,
) {
  if (
    currentEquipment[y] !== undefined &&
    currentEquipment[y][x] !== undefined
  ) {
    return currentEquipment[y][x];
  }

  return [] as IInstalledEquipment[];
}

// A floor or a fence in a holder is an item on the holder, not on the ground.
function getEquipmentMap(
  farmItems: IFarmItems<TFarmItem[]>,
  date: number,
  isWanted: (equipmentId: string) => boolean,
) {
  const equipmentMap: IInstalledEquipment[][] = [];

  forEachFarmItem<TFarmItem>(farmItems, (farmItem) => {
    if (
      farmItem.type !== "equipment" ||
      farmItem.slot !== undefined ||
      !isWanted(farmItem.equipmentId) ||
      !isEquipmentHereToday(farmItem, date)
    ) {
      return;
    }

    if (equipmentMap[farmItem.x] === undefined) {
      equipmentMap[farmItem.x] = [];
    }

    equipmentMap[farmItem.x][farmItem.y] = farmItem;
  });

  return equipmentMap;
}

export function getFlooringMap(
  currentEquipment: IFarmItems<TFarmItem[]>,
  date: number,
) {
  return getEquipmentMap(currentEquipment, date, isFloorItem);
}

export function getFenceMap(
  currentEquipment: IFarmItems<TFarmItem[]>,
  date: number,
) {
  return getEquipmentMap(currentEquipment, date, isFenceItem).map((column) =>
    column.map(({ skin }) => skin),
  );
}
