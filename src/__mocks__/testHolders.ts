// Plans of holders and the things in them, for the tests of the holders.
import { items } from "../data/game/items.json";
import {
  checkEquipmentDrag,
  equipmentForRegion,
} from "../helpers/equipmentPlacement";
import type { ICurrentItems } from "../helpers/itemPlacement";
import { planRegionErase } from "../helpers/regionErase";
import type { IPlanThings } from "../helpers/shownDays";
import { testFarmMap } from "./testFarmMap";

export function thing(
  equipmentId: string,
  { x, y }: IFarmTile,
  dateInstalled: number,
  more: Partial<IInstalledEquipment> = {},
): IInstalledEquipment {
  return {
    dateInstalled,
    equipmentId,
    skin: items[equipmentId].skinOrder[0],
    type: "equipment",
    x,
    y,
    ...more,
  };
}

export function byTile<T extends TFarmItem>(things: readonly T[]) {
  const byRow: IFarmItems<T[]> = {};

  things.forEach((farmItem) => {
    byRow[farmItem.y] = {
      ...byRow[farmItem.y],
      [farmItem.x]: [...(byRow[farmItem.y]?.[farmItem.x] ?? []), farmItem],
    };
  });

  return byRow;
}

export function planOf(...equipment: IInstalledEquipment[]): IPlanThings {
  return {
    currentBuildings: [],
    currentCrops: {},
    currentEquipment: byTile(equipment),
    farmMap: testFarmMap,
  };
}

export const cursorOn = ({ x, y }: IFarmTile) => ({
  x1: x,
  x2: x,
  y1: y,
  y2: y,
});

export function drag(
  equipmentId: string,
  region: ReturnType<typeof cursorOn>,
  date: number,
  plan: ICurrentItems,
) {
  return checkEquipmentDrag(
    equipmentForRegion({ id: equipmentId, type: "equipment" }, region, date),
    plan,
    testFarmMap,
  );
}

export function eraseOn<T extends ICurrentItems>(
  plan: T,
  tile: IFarmTile,
  date: number,
) {
  const erase = planRegionErase(plan, testFarmMap, cursorOn(tile), date);

  return {
    plan: { ...plan, currentEquipment: erase.equipment },
    taken: erase.erasedItems,
  };
}
