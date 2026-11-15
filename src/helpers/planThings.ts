import { crops } from "../data/game/crops.json";
import { isSolidBuildingTile } from "./defaultBuildings";
import { getFarmItemTiles, isRugItem } from "./furniture";
import { getItemSkin, isFloorItem, isGrassItem } from "./items";
import {
  getDoorTile,
  getFootprintTiles,
  toPlacedBuildingOn,
} from "./plannedBuildings";

export type TPlanThing = IPlannedBuilding | TFarmItem;

export function isBuilding(thing: TPlanThing): thing is IPlannedBuilding {
  return "buildingId" in thing;
}

export function isHeldThing(
  thing: TPlanThing,
): thing is IInstalledEquipment & { slot: THeldSlot } {
  return (
    !isBuilding(thing) && thing.type === "equipment" && thing.slot !== undefined
  );
}

// A floor on a sign is held, so it is not on the ground.
export function isFloorThing(thing: TPlanThing) {
  return (
    !isBuilding(thing) &&
    thing.type === "equipment" &&
    !isHeldThing(thing) &&
    isFloorItem(thing.equipmentId)
  );
}

// A starter on a table is held, so it is an item there, not grass.
export function isGrassThing(thing: TPlanThing) {
  return (
    !isBuilding(thing) &&
    thing.type === "equipment" &&
    !isHeldThing(thing) &&
    isGrassItem(thing.equipmentId)
  );
}

export function isGiantCropThing(
  thing: TPlanThing,
): thing is IPlantedGiantCrop {
  return !isBuilding(thing) && thing.type === "giantCrop";
}

export function isBushThing(thing: TPlanThing): thing is IPlantedBush {
  return !isBuilding(thing) && thing.type === "bush";
}

export function isFixedBushThing(thing: TPlanThing) {
  return isBushThing(thing) && !thing.destroyable;
}

// A rug on a table is held, so it is not on the ground.
export function isRugThing(thing: TPlanThing) {
  return (
    !isBuilding(thing) &&
    thing.type === "equipment" &&
    !isHeldThing(thing) &&
    isRugItem(thing.equipmentId)
  );
}

export function getStartDay(thing: TPlanThing) {
  if (isBuilding(thing)) {
    return thing.datePlaced;
  }

  return thing.type === "equipment" ? thing.dateInstalled : thing.datePlanted;
}

export function getThingTiles(thing: TPlanThing): IFarmTile[] {
  return isBuilding(thing) ? getFootprintTiles(thing) : getFarmItemTiles(thing);
}

// The player walks over crops, but not over a crop on a trellis
// (HoeDirt.isPassable), a fruit tree, a bush or a giant crop (FruitTree,
// Bush, ResourceClump.isPassable). The export marks the items that the player
// walks over, such as floors and torches, and the player can open a gate
// (Fence.isPassable).
export function letsPlayerPass(farmItem: TFarmItem) {
  if (farmItem.type === "crop") {
    return !crops[farmItem.cropId].trellis;
  }

  if (
    farmItem.type === "tree" ||
    farmItem.type === "giantCrop" ||
    farmItem.type === "bush"
  ) {
    return false;
  }

  const skin = getItemSkin(farmItem.equipmentId, farmItem.skin);

  return skin?.passable === true || skin?.fence?.gate === true;
}

// The game checks the tile below the door only on the order day
// (GameLocation.buildStructure: isBuildable with onlyNeedsToBePassable, or
// isPath). A held thing is on its holder, which is what blocks the tile.
export function blocksDoorOn(
  thing: TPlanThing,
  { x, y }: IFarmTile,
  date: number,
) {
  if (isBuilding(thing)) {
    return isSolidBuildingTile(toPlacedBuildingOn(thing, date), x, y);
  }

  return !isHeldThing(thing) && !letsPlayerPass(thing);
}

// A building that goes down on the start day of a new thing needs the tile
// below its door on that day.
export function findDoorBlockedBy(
  plannedBuildings: readonly IPlannedBuilding[],
  thing: TPlanThing,
  tile: IFarmTile,
) {
  const date = getStartDay(thing);

  return plannedBuildings.find((plannedBuilding) => {
    const doorTile = getDoorTile(plannedBuilding);

    return (
      plannedBuilding.datePlaced === date &&
      doorTile?.x === tile.x &&
      doorTile.y === tile.y &&
      blocksDoorOn(thing, tile, date)
    );
  });
}
