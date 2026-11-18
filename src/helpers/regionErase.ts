import { eraseEachBuilding } from "./buildingErase";
import type { IDragRegion } from "./dragPlacement";
import { findEraseEnds, type IEraseEnd } from "./eraseEnds";
import { type IFixedErase, planFixedErase } from "./fixedBuildingErase";
import {
  changeOnTiles,
  destroyCrops,
  destroyEquipment,
  type TFarmItemDays,
} from "./itemErase";
import type { ICurrentItems } from "./itemPlacement";
import { keepEnds } from "./keptEnds";
import { getShownDays } from "./shownDays";
import { findRegionTops } from "./tileLayers";

// buildings, crops and equipment are the plan after the erase, and
// erasedBuildings and erasedItems are the things of the plan that the erase
// takes. The other things that an erase changes keep their ends (keptEnds).
// ends are the ends that the erase gives the things that it does not take,
// on their first day (eraseEnds), so those things leave the plan.
export interface IRegionErase {
  buildings: IPlannedBuilding[];
  crops: IFarmCrops;
  ends: readonly IEraseEnd[];
  equipment: IFarmEquipment;
  erasedBuildings: IPlannedBuilding[];
  erasedItems: readonly TFarmItem[];
  fixed: IFixedErase;
}

// Each tile of the region loses only its top thing (tileLayers), as it shows
// on the date.
export function planRegionErase(
  currentItems: ICurrentItems,
  farmMap: IFarmMap,
  region: IDragRegion,
  date: number,
): IRegionErase {
  const plan = { ...currentItems, farmMap };
  const daysOf: TFarmItemDays = (farmItem) => getShownDays(plan, farmItem);
  const plannedBuildings = currentItems.currentBuildings ?? [];
  const tops = findRegionTops(currentItems, farmMap, region, date);
  const erasedBuildings = plannedBuildings.filter((plannedBuilding) =>
    tops.buildings.has(plannedBuilding),
  );
  const erased = {
    buildings: eraseEachBuilding(plannedBuildings, erasedBuildings, date),
    crops: changeOnTiles(currentItems.currentCrops, tops.farmItems, (crop) =>
      destroyCrops([crop], date, daysOf),
    ),
    equipment: changeOnTiles(
      currentItems.currentEquipment,
      tops.farmItems,
      (installed) => destroyEquipment([installed], date, daysOf),
    ),
  };
  const erasedThings = [...erasedBuildings, ...tops.farmItems];
  const ends = findEraseEnds(plan, erasedThings, date);
  const endedThings = ends.map(({ thing }) => thing);

  return {
    ...keepEnds(plan, erased, erasedThings, date, endedThings),
    ends,
    erasedBuildings,
    erasedItems: tops.farmItems,
    fixed: planFixedErase(currentItems, farmMap, tops.fixedSpots, date),
  };
}
