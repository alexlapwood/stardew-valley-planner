import { getCropsAtLocation, getEquipmentAtLocation } from "./farm";
import type { ICurrentItems } from "./itemPlacement";
import { canBuildAt, canWalkAt, type IPlacementDays } from "./placementRules";
import { getDoorTile, getFootprintTiles } from "./plannedBuildings";
import { findDoorBlockedBy, letsPlayerPass } from "./planThings";
import {
  getNewThingDays,
  getShownPlan,
  getShownPlanBuildings,
  toStoredBuilding,
} from "./shownDays";
import {
  findBushBlocker,
  findGroundBlocker,
  findInTheWayOn,
  findThingBlocker,
  type TTileBlocker,
} from "./tileBlockers";
import { isInTheWayOf } from "./tileSharing";

// blocker is the cause on the first blocked tile.
export interface IBuildingCheck {
  blockedTiles: IFarmTile[];
  blocker?: TTileBlocker;
  fits: boolean;
  freeTiles: IFarmTile[];
}

// days are the days that the building shows once it goes down, and orderDay
// is the first of them.
interface IBuildingDays {
  days: IPlacementDays;
  orderDay: IPlacementDays;
}

function getFarmItemsAt(currentItems: ICurrentItems, { x, y }: IFarmTile) {
  return [
    ...getCropsAtLocation(currentItems.currentCrops, x, y),
    ...getEquipmentAtLocation(currentItems.currentEquipment, x, y),
  ];
}

// A building never blocks itself, so the check can run again for a building
// that is in the plan. The tile flags are cached for each list of buildings,
// so the list stays the same when the building is not in it.
function getOtherBuildings(
  { currentBuildings = [] }: ICurrentItems,
  plannedBuilding: IPlannedBuilding,
) {
  const stored = toStoredBuilding(plannedBuilding);

  return currentBuildings.includes(stored)
    ? currentBuildings.filter((other) => other !== stored)
    : currentBuildings;
}

// The game checks the tile below the door only on the order day, and needs
// only ground that the player can walk on there (GameLocation.buildStructure:
// isBuildable with onlyNeedsToBePassable, or isPath). It also checks for the
// characters and the animals that stop the player, which the plan does not
// have.
function canOpenDoorAt(
  doorTile: IFarmTile,
  currentItems: ICurrentItems,
  farmMap: IFarmMap,
  orderDay: IPlacementDays,
) {
  return (
    canWalkAt(farmMap, doorTile.x, doorTile.y, orderDay) &&
    findInTheWayOn(
      getFarmItemsAt(currentItems, doorTile),
      orderDay,
      (farmItem) => !letsPlayerPass(farmItem),
    ) === undefined
  );
}

function findTileBlocker(
  plannedBuilding: IPlannedBuilding,
  tile: IFarmTile,
  { currentItems, farmMap }: { currentItems: ICurrentItems; farmMap: IFarmMap },
  { days, orderDay }: IBuildingDays,
): TTileBlocker | undefined {
  if (!canBuildAt(farmMap, tile.x, tile.y, days)) {
    return findGroundBlocker(farmMap, tile, days);
  }

  const thingBlocker =
    findBushBlocker(farmMap, tile, days) ??
    findThingBlocker(getFarmItemsAt(currentItems, tile), orderDay, (farmItem) =>
      isInTheWayOf(farmItem, plannedBuilding, tile),
    );

  if (thingBlocker !== undefined) {
    return thingBlocker;
  }

  return findDoorBlockedBy(days.buildings, plannedBuilding, tile) === undefined
    ? undefined
    : { type: "door" };
}

// The things of the plan are on the tiles on the days that they show. A new
// building goes down when nothing is in its way on the order day, and it
// shows until a later thing that cannot share its tiles starts (shownDays),
// so its tiles need to take it only on those days.
export function checkBuildingToPlace(
  plannedBuilding: IPlannedBuilding,
  plan: ICurrentItems,
  farmMap: IFarmMap,
): IBuildingCheck {
  const currentItems = getShownPlan(plan, farmMap);
  const otherBuildings = getOtherBuildings(plan, plannedBuilding);
  const days: IPlacementDays = {
    ...getNewThingDays(
      { ...plan, currentBuildings: otherBuildings },
      plannedBuilding,
    ),
    buildings: getShownPlanBuildings(plan, otherBuildings),
    cutBushes: currentItems.currentCutBushes,
  };
  const buildingDays = { days, orderDay: { ...days, lastDay: days.firstDay } };
  const freeTiles: IFarmTile[] = [];
  const blockedTiles: IFarmTile[] = [];
  const blockers: TTileBlocker[] = [];

  getFootprintTiles(plannedBuilding).forEach((tile) => {
    const tileBlocker = findTileBlocker(
      plannedBuilding,
      tile,
      { currentItems, farmMap },
      buildingDays,
    );

    if (tileBlocker === undefined) {
      freeTiles.push(tile);
    } else {
      blockedTiles.push(tile);
      blockers.push(tileBlocker);
    }
  });

  const doorTile = getDoorTile(plannedBuilding);

  if (
    doorTile !== undefined &&
    !canOpenDoorAt(doorTile, currentItems, farmMap, buildingDays.orderDay)
  ) {
    blockedTiles.push(doorTile);
    blockers.push({ type: "door" });
  }

  return {
    blockedTiles,
    blocker: blockers.at(0),
    fits: blockedTiles.length === 0,
    freeTiles,
  };
}
