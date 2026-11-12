import { eraseEachBuilding } from "./buildingErase";
import { type IBushErase, planBushErase } from "./bushCuts";
import type { IDragRegion } from "./dragPlacement";
import { type IFixedErase, planFixedErase } from "./fixedBuildingErase";
import {
  destroyCrops,
  destroyEquipment,
  type TFarmItemDays,
} from "./itemErase";
import type { ICurrentItems } from "./itemPlacement";
import { getShownDays } from "./shownDays";
import { findRegionTops } from "./tileLayers";

// buildings, crops and equipment are the plan after the erase, and
// erasedBuildings and erasedItems are the things of the plan that the erase
// changes.
export interface IRegionErase {
  buildings: IPlannedBuilding[];
  bushes: IBushErase;
  crops: IFarmCrops;
  equipment: IFarmEquipment;
  erasedBuildings: IPlannedBuilding[];
  erasedItems: readonly TFarmItem[];
  fixed: IFixedErase;
}

// The preview runs this for each frame, so the plan that it reads must not
// change: each erased tile gets a new list of its things.
function eraseTiles<T extends TFarmItem>(
  farmItems: IFarmItems<T[]>,
  erasedItems: readonly TFarmItem[],
  destroy: (farmItem: T) => T[],
) {
  let erased: IFarmItems<T[]> | undefined;

  erasedItems.forEach((erasedItem) => {
    const { x, y } = erasedItem;
    const tileItems = farmItems[y]?.[x];

    if (
      tileItems === undefined ||
      !tileItems.some((farmItem) => farmItem === erasedItem)
    ) {
      return;
    }

    if (erased === undefined) {
      erased = { ...farmItems };
    }

    erased[y] = {
      ...erased[y],
      [x]: tileItems.flatMap((farmItem) =>
        farmItem === erasedItem ? destroy(farmItem) : [farmItem],
      ),
    };
  });

  return erased ?? farmItems;
}

// Each tile of the region loses only its top thing (tileLayers), as it shows
// on the date. The bushes go last, because a bush that the erase gives back
// stays until the next thing that the erase leaves on its tiles.
export function planRegionErase(
  currentItems: ICurrentItems,
  farmMap: IFarmMap,
  region: IDragRegion,
  date: number,
): IRegionErase {
  const daysOf: TFarmItemDays = (farmItem) =>
    getShownDays(currentItems, farmItem);
  const plannedBuildings = currentItems.currentBuildings ?? [];
  const tops = findRegionTops(currentItems, farmMap, region, date);
  const erasedBuildings = plannedBuildings.filter((plannedBuilding) =>
    tops.buildings.has(plannedBuilding),
  );
  const crops = eraseTiles(currentItems.currentCrops, tops.farmItems, (crop) =>
    destroyCrops([crop], date, daysOf),
  );
  const equipment = eraseTiles(
    currentItems.currentEquipment,
    tops.farmItems,
    (installed) => destroyEquipment([installed], date, daysOf),
  );
  const buildings = eraseEachBuilding(plannedBuildings, erasedBuildings, date);
  const bushes = planBushErase(farmMap, currentItems, region, date, {
    currentBuildings: buildings,
    currentCrops: crops,
    currentEquipment: equipment,
  });

  return {
    buildings,
    bushes,
    crops,
    equipment,
    erasedBuildings,
    erasedItems: tops.farmItems,
    fixed: planFixedErase(currentItems, farmMap, tops.fixedSpots, date),
  };
}
