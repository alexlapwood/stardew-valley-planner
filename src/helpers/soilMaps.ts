/* oxlint-disable max-lines -- the soil, water and scarecrow maps share the range marks and the rule for things on the ground */
import { findBushOn } from "./bushes";
import { forEachFarmItem, isCropHereToday, isEquipmentHereToday } from "./farm";
import { getFarmItemTiles } from "./furniture";
import { isGiantCropHereToday } from "./giantCrops";
import { getItemSkin, getRangeOffsets } from "./items";
import { canPlantAt, canWaterAt, type IPlacementDays } from "./placementRules";
import { isRugThing } from "./planThings";
import { getWaterRangeOn } from "./sprinklerRange";
import { isTreeHereToday } from "./tree";

type TTileTest = (x: number, y: number) => boolean;

function onlyOn(
  buildings: readonly IPlannedBuilding[],
  date: number,
): IPlacementDays {
  return { buildings, firstDay: date, lastDay: date };
}

// The game cannot hoe the tiles of a bush, so it does not water them, and a
// crop area has no crop there (GameLocation.IsTileOccupiedBy). farmItems are
// the things as they show.
const hasNoBushOn =
  (farmItems: IFarmItems<readonly TFarmItem[]>, date: number) =>
  (x: number, y: number) =>
    findBushOn(farmItems, { x, y }, date) === undefined;

function markRangeOnSoil(
  tileMap: (number | undefined)[][],
  range: IItemRange,
  x: number,
  y: number,
  isInRange: TTileTest,
) {
  getRangeOffsets(range).forEach(([dx, dy]) => {
    if (isInRange(x + dx, y + dy)) {
      tileMap[x + dx] = tileMap[x + dx] ?? [];
      tileMap[x + dx][y + dy] = 0;
    }
  });
}

type TSoilMap = (number | undefined)[][];

// A sprinkler or a scarecrow in a holder is an item that the holder shows,
// so it does nothing.
const isOnGroundToday = (farmItem: TFarmItem, date: number) =>
  farmItem.type === "equipment" &&
  farmItem.slot === undefined &&
  isEquipmentHereToday(farmItem, date);

// A part in a sprinkler can change its range on the days that it is there.
// farmItems are the things as they show.
function markWateredRange(
  soilMap: TSoilMap,
  farmItems: IFarmItems<TFarmItem[]>,
  farmItem: TFarmItem,
  { canWaterTile, date }: IWaterScene,
) {
  if (farmItem.type !== "equipment" || !isOnGroundToday(farmItem, date)) {
    return;
  }

  const waterRange = getWaterRangeOn(farmItems, farmItem, date);

  if (waterRange !== undefined) {
    markRangeOnSoil(soilMap, waterRange, farmItem.x, farmItem.y, canWaterTile);
  }
}

interface IWaterScene {
  canWaterTile: TTileTest;
  date: number;
}

function getWaterScene(
  farmMap: IFarmMap,
  buildings: readonly IPlannedBuilding[],
  date: number,
  farmItems: IFarmItems<TFarmItem[]>,
): IWaterScene {
  const days = onlyOn(buildings, date);
  const isBare = hasNoBushOn(farmItems, date);

  return {
    canWaterTile: (x, y) => canWaterAt(farmMap, x, y, days) && isBare(x, y),
    date,
  };
}

const isCropOn = (farmItem: TFarmItem, date: number) =>
  farmItem.type === "crop" && isCropHereToday(farmItem, date);

const hasCropOn = (
  farmItems: IFarmItems<TFarmItem[]>,
  { x, y }: IFarmTile,
  date: number,
) => (farmItems[y]?.[x] ?? []).some((farmItem) => isCropOn(farmItem, date));

// The soil under a giant crop has no crop, so it goes in a few nights
// (GameLocation.DayUpdate), and the plan draws no soil there.
function isStandingOnTile(farmItem: TFarmItem, date: number) {
  if (farmItem.type === "equipment") {
    return isEquipmentHereToday(farmItem, date);
  }

  if (farmItem.type === "giantCrop") {
    return isGiantCropHereToday(farmItem, date);
  }

  return farmItem.type === "tree" && isTreeHereToday(farmItem, date);
}

// The hoe cannot dig under a rug, so a rug tile has soil only under a crop.
// The game draws that soil over the rug
// (SV › GameLocation.drawFloorDecorations).
function getTilesWithNoSoil(
  farmItems: IFarmItems<TFarmItem[]>,
  farmItem: TFarmItem,
  date: number,
) {
  const tiles = getFarmItemTiles(farmItem);

  return isRugThing(farmItem)
    ? tiles.filter((tile) => !hasCropOn(farmItems, tile, date))
    : tiles;
}

function clearSoilUnderItems(
  soilMap: TSoilMap,
  farmItems: IFarmItems<TFarmItem[]>,
  date: number,
) {
  forEachFarmItem<TFarmItem>(farmItems, (farmItem) => {
    if (!isStandingOnTile(farmItem, date)) {
      return;
    }

    getTilesWithNoSoil(farmItems, farmItem, date).forEach(({ x, y }) => {
      if (soilMap[x]?.[y] !== undefined) {
        soilMap[x][y] = undefined;
      }
    });
  });
}

export function getSoilMap(
  farmItems: IFarmItems<TFarmItem[]>,
  date: number,
  farmMap: IFarmMap,
  buildings: readonly IPlannedBuilding[] = [],
) {
  const soilMap: TSoilMap = [];
  const scene = getWaterScene(farmMap, buildings, date, farmItems);

  forEachFarmItem<TFarmItem>(farmItems, (farmItem) => {
    const { x, y } = farmItem;

    if (isCropOn(farmItem, date)) {
      soilMap[x] = soilMap[x] ?? [];
      soilMap[x][y] = 0;
    }

    markWateredRange(soilMap, farmItems, farmItem, scene);
  });

  clearSoilUnderItems(soilMap, farmItems, date);

  return soilMap;
}

export function getWateredSoilMap(
  farmItems: IFarmItems<TFarmItem[]>,
  date: number,
  farmMap: IFarmMap,
  buildings: readonly IPlannedBuilding[] = [],
) {
  const soilMap: TSoilMap = [];
  const scene = getWaterScene(farmMap, buildings, date, farmItems);

  forEachFarmItem<TFarmItem>(farmItems, (farmItem) => {
    markWateredRange(soilMap, farmItems, farmItem, scene);
  });

  clearSoilUnderItems(soilMap, farmItems, date);

  return soilMap;
}

// farmItems are the things as they show.
export function getScarecrowMap(
  farmItems: IFarmItems<TFarmItem[]>,
  date: number,
  farmMap: IFarmMap,
  buildings: readonly IPlannedBuilding[] = [],
) {
  const scarecrowMap: number[][] = [];
  const days = onlyOn(buildings, date);
  const isBare = hasNoBushOn(farmItems, date);
  const canPlantTile = (x: number, y: number) =>
    canPlantAt(farmMap, x, y, days) && isBare(x, y);

  forEachFarmItem<TFarmItem>(farmItems, (installedEquipment) => {
    if (installedEquipment.type !== "equipment") {
      return;
    }

    const { x, y } = installedEquipment;
    const crowRange = getItemSkin(
      installedEquipment.equipmentId,
      installedEquipment.skin,
    )?.crowRange;

    if (crowRange === undefined || !isOnGroundToday(installedEquipment, date)) {
      return;
    }

    markRangeOnSoil(scarecrowMap, crowRange, x, y, canPlantTile);
    scarecrowMap[x] = scarecrowMap[x] ?? [];
    scarecrowMap[x][y] = 0;
  });

  return scarecrowMap;
}
