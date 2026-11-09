import { forEachFarmItem, isCropHereToday, isEquipmentHereToday } from "./farm";
import { getFarmItemTiles } from "./furniture";
import { getItemSkin, getRangeOffsets } from "./items";
import { canPlantAt, canWaterAt, type IPlacementDays } from "./placementRules";
import { isRugThing } from "./planThings";
import { isTreeHereToday } from "./tree";

type TTileTest = (x: number, y: number) => boolean;

function onlyOn(
  buildings: readonly IPlannedBuilding[],
  date: number,
  cutBushes: readonly ICutBush[],
): IPlacementDays {
  return { buildings, cutBushes, firstDay: date, lastDay: date };
}

function markRangeOnSoil(
  tileMap: (number | undefined)[][],
  range: IItemRange,
  x: number,
  y: number,
  isInRange: TTileTest,
) {
  getRangeOffsets(range).forEach(([dx, dy]) => {
    if (!isInRange(x + dx, y + dy)) {
      return;
    }

    if (tileMap[x + dx] === undefined) {
      tileMap[x + dx] = [];
    }

    tileMap[x + dx][y + dy] = 0;
  });
}

type TSoilMap = (number | undefined)[][];

function markWateredRange(
  soilMap: TSoilMap,
  farmItem: TFarmItem,
  date: number,
  canWaterTile: TTileTest,
) {
  if (farmItem.type !== "equipment" || !isEquipmentHereToday(farmItem, date)) {
    return;
  }

  const waterRange = getItemSkin(
    farmItem.equipmentId,
    farmItem.skin,
  )?.waterRange;

  if (waterRange !== undefined) {
    markRangeOnSoil(soilMap, waterRange, farmItem.x, farmItem.y, canWaterTile);
  }
}

function canWaterOn(
  farmMap: IFarmMap,
  buildings: readonly IPlannedBuilding[],
  date: number,
  cutBushes: readonly ICutBush[],
): TTileTest {
  const days = onlyOn(buildings, date, cutBushes);

  return (x, y) => canWaterAt(farmMap, x, y, days);
}

const isCropOn = (farmItem: TFarmItem, date: number) =>
  farmItem.type === "crop" && isCropHereToday(farmItem, date);

const hasCropOn = (
  farmItems: IFarmItems<TFarmItem[]>,
  { x, y }: IFarmTile,
  date: number,
) => (farmItems[y]?.[x] ?? []).some((farmItem) => isCropOn(farmItem, date));

function isStandingOnTile(farmItem: TFarmItem, date: number) {
  if (farmItem.type === "equipment") {
    return isEquipmentHereToday(farmItem, date);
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
  cutBushes: readonly ICutBush[] = [],
) {
  const soilMap: TSoilMap = [];
  const canWaterTile = canWaterOn(farmMap, buildings, date, cutBushes);

  forEachFarmItem<TFarmItem>(farmItems, (farmItem) => {
    const { x, y } = farmItem;

    if (isCropOn(farmItem, date)) {
      if (soilMap[x] === undefined) {
        soilMap[x] = [];
      }

      soilMap[x][y] = 0;
    }

    markWateredRange(soilMap, farmItem, date, canWaterTile);
  });

  clearSoilUnderItems(soilMap, farmItems, date);

  return soilMap;
}

export function getWateredSoilMap(
  farmItems: IFarmItems<TFarmItem[]>,
  date: number,
  farmMap: IFarmMap,
  buildings: readonly IPlannedBuilding[] = [],
  cutBushes: readonly ICutBush[] = [],
) {
  const soilMap: TSoilMap = [];
  const canWaterTile = canWaterOn(farmMap, buildings, date, cutBushes);

  forEachFarmItem<TFarmItem>(farmItems, (farmItem) => {
    markWateredRange(soilMap, farmItem, date, canWaterTile);
  });

  clearSoilUnderItems(soilMap, farmItems, date);

  return soilMap;
}

export function getScarecrowMap(
  currentEquipment: IFarmItems<TFarmItem[]>,
  date: number,
  farmMap: IFarmMap,
  buildings: readonly IPlannedBuilding[] = [],
  cutBushes: readonly ICutBush[] = [],
) {
  const scarecrowMap: number[][] = [];
  const days = onlyOn(buildings, date, cutBushes);
  const canPlantTile = (x: number, y: number) =>
    canPlantAt(farmMap, x, y, days);

  forEachFarmItem<TFarmItem>(currentEquipment, (installedEquipment) => {
    if (installedEquipment.type !== "equipment") {
      return;
    }

    const { x, y } = installedEquipment;
    const crowRange = getItemSkin(
      installedEquipment.equipmentId,
      installedEquipment.skin,
    )?.crowRange;

    if (
      crowRange === undefined ||
      !isEquipmentHereToday(installedEquipment, date)
    ) {
      return;
    }

    markRangeOnSoil(scarecrowMap, crowRange, x, y, canPlantTile);

    if (scarecrowMap[x] === undefined) {
      scarecrowMap[x] = [];
    }

    scarecrowMap[x][y] = 0;
  });

  return scarecrowMap;
}
