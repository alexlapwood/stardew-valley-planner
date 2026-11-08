import { findBushOver } from "./bushes";
import { type IDaySpan, isOverlapping } from "./daySpan";
import { getDefaultBuildings, isInSpot } from "./defaultBuildings";
import { getFarmItemDays } from "./farm";
import { flagsAt, isOnMap } from "./farmMap";
import type { IPlacementDays } from "./placementRules";
import { isOnPlannedBuilding } from "./plannedBuildings";

export type TTileBlocker =
  | { type: "building" }
  | { type: "door" }
  | { type: "ground" }
  | { type: "thing" }
  | { type: "water" };

export type TFarmItemTest = (farmItem: TFarmItem) => boolean;

export function findInTheWayOn(
  farmItems: readonly TFarmItem[],
  days: IDaySpan,
  isInTheWay: TFarmItemTest,
) {
  return farmItems
    .filter(
      (farmItem) =>
        isInTheWay(farmItem) && isOverlapping(getFarmItemDays(farmItem), days),
    )
    .toSorted(
      (a, b) => getFarmItemDays(a).firstDay - getFarmItemDays(b).firstDay,
    )
    .at(0);
}

// The tile does not take a building on some of its days.
export function findGroundBlocker(
  farmMap: IFarmMap,
  { x, y }: IFarmTile,
  { buildings: otherBuildings, ...buildingDays }: IPlacementDays,
): TTileBlocker {
  const { water } = farmMap.ruleFlags;

  if (isOnMap(farmMap, x, y) && (flagsAt(farmMap, x, y) & water) === water) {
    return { type: "water" };
  }

  const isUnderBuilding =
    getDefaultBuildings(farmMap).some(({ spot }) => isInSpot(spot, x, y)) ||
    isOnPlannedBuilding(otherBuildings, x, y, buildingDays);

  return isUnderBuilding ? { type: "building" } : { type: "ground" };
}

// The game needs the bushes cut before it builds on their tiles
// (GameLocation.isBuildable).
export function findBushBlocker(
  farmMap: IFarmMap,
  tile: IFarmTile,
  days: IPlacementDays,
): TTileBlocker | undefined {
  return findBushOver(farmMap, tile, days, days.cutBushes) === undefined
    ? undefined
    : { type: "thing" };
}

export function findThingBlocker(
  farmItems: readonly TFarmItem[],
  buildingDays: IDaySpan,
  isInTheWay: TFarmItemTest,
): TTileBlocker | undefined {
  return findInTheWayOn(farmItems, buildingDays, isInTheWay) === undefined
    ? undefined
    : { type: "thing" };
}
