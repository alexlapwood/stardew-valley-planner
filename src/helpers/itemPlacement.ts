import { type IDaySpan, isOnDay } from "./daySpan";
import { isInSpot } from "./defaultBuildings";
import { getFarmItemDays } from "./farm";
import { getFarmItemsOn } from "./furniture";
import { findTileHolder } from "./holderFinds";
import {
  canInstallAt,
  canPlaceGiantCropAt,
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
import { getNewThingDays, getShownPlan, type IPlanThings } from "./shownDays";
import { canTapOn } from "./tapperTrees";
import { isInTheWayOf } from "./tileSharing";
import type { IGrowthPlan } from "./treeGrowth";

export interface ICurrentItems {
  currentBuildings?: readonly IPlannedBuilding[];
  currentCrops: IFarmCrops;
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

// An old thing that cannot share the tile with the new item and shows on the
// start day of the item is in its way, so the item ends no thing on its own
// tiles. A new wild tree can still keep a tree beside it small, which ends
// the tapper on that tree (tapperCuts). currentItems are the things as they
// show, and isReplaced finds the old things that the item takes the place of,
// which are not in its way.
function findInTheWayAt(
  currentItems: ICurrentItems,
  farmItem: TFarmItem,
  tile: IFarmTile,
  isReplaced: (old: TFarmItem) => boolean = () => false,
): TPlanThing | undefined {
  const date = getStartDay(farmItem);
  const buildings = currentItems.currentBuildings ?? [];
  const isInTheWay = (old: TPlanThing, days: IDaySpan) =>
    isOnDay(days, date) && isInTheWayOf(old, farmItem, tile);

  return (
    getFarmItemsOn(currentItems, tile).find(
      (old) => !isReplaced(old) && isInTheWay(old, getFarmItemDays(old)),
    ) ??
    buildings.find(
      (old) =>
        isInSpot(getFootprint(old), tile.x, tile.y) &&
        isInTheWay(old, getBuildingDays(old)),
    ) ??
    findDoorBlockedBy(buildings, farmItem, tile)
  );
}

export function findInTheWay(
  currentItems: ICurrentItems,
  farmItem: TFarmItem,
  isReplaced?: (old: TFarmItem) => boolean,
) {
  for (const tile of getThingTiles(farmItem)) {
    const old = findInTheWayAt(currentItems, farmItem, tile, isReplaced);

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
  plan: IPlanThings,
  currentItems: ICurrentItems,
  fitsTile: TTileRule<T>,
): ITileFit[] {
  const days: IPlacementDays = {
    ...getNewThingDays(plan, newItem),
    buildings: currentItems.currentBuildings ?? [],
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
  plan: IPlanThings,
  fitsTile: TTileRule<T>,
) {
  const currentItems = getShownPlan(plan);
  const placed: T[] = [];
  const refused: T[] = [];

  newItems.forEach((newItem) => {
    const tiles = fitNewItem(newItem, plan, currentItems, fitsTile);

    (tiles.every(({ fits }) => fits) ? placed : refused).push(newItem);
  });

  return { placed, refused };
}

// A held thing needs only its holder on its start day, because it ends when
// its holder goes. A tree takes a tapper only on a day that it can be tapped
// (tapperTrees). currentItems are the things as they show.
function hasHolderFor(
  held: IInstalledEquipment,
  plan: IGrowthPlan,
  currentItems: ICurrentItems,
) {
  const holder = findTileHolder(currentItems, held, held.dateInstalled);

  return (
    holder !== undefined &&
    (holder.type !== "tree" || canTapOn(plan, holder, held.dateInstalled))
  );
}

export function fitEquipment(
  equipmentToInstall: IInstalledEquipment,
  plan: ICurrentItems,
  currentItems: ICurrentItems,
  farmMap: IFarmMap,
) {
  const mapPlan = { ...plan, farmMap };

  return fitNewItem(
    equipmentToInstall,
    mapPlan,
    currentItems,
    (newItem, { x, y }, days) =>
      isHeldThing(newItem)
        ? hasHolderFor(newItem, mapPlan, currentItems)
        : canInstallAt(farmMap, newItem, x, y, days),
  );
}

export function fitGiantCrop(
  giantCropToPlant: IPlantedGiantCrop,
  plan: ICurrentItems,
  currentItems: ICurrentItems,
  farmMap: IFarmMap,
) {
  return fitNewItem(
    giantCropToPlant,
    { ...plan, farmMap },
    currentItems,
    ({ giantCropId }, tile, days) =>
      canPlaceGiantCropAt(farmMap, giantCropId, tile, days),
  );
}

export function checkCropsToPlant(
  cropsToPlant: readonly IPlantedCrop[],
  plan: ICurrentItems,
  farmMap: IFarmMap,
) {
  const { placed, refused } = checkNewItems(
    cropsToPlant,
    { ...plan, farmMap },
    (_, { x, y }, days) => canPlantAt(farmMap, x, y, days),
  );

  return { plantableCrops: placed, unplantableCrops: refused };
}
