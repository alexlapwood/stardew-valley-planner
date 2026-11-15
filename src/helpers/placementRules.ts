import { giantCrops } from "../data/game/giantCrops.json";
import { grass } from "../data/game/grass.json";
import {
  getPlacementFlags,
  getTileFlagsOverDays,
  type ITileFlagsOverDays,
} from "./buildingTileRules";
import { isCrabPot } from "./crabPots";
import type { IDaySpan } from "./daySpan";
import {
  getDefaultBuildings,
  isOnDefaultBuilding,
  isSolidBuildingTile,
} from "./defaultBuildings";
import { flagsAt, isOnMap } from "./farmMap";
import { isFurnitureItem } from "./furniture";
import { canPlaceFurnitureOn } from "./furnitureTileRules";
import { isHeldOnlyItem, isTapper } from "./holders";
import { getItemSkin, isFloorItem, isGrassItem } from "./items";
import {
  getPlacedBuildingsOver,
  isOnPlannedBuilding,
} from "./plannedBuildings";

const saplingTile = 1;

type TPlacedEquipment = Pick<IInstalledEquipment, "equipmentId" | "skin">;

// A thing stays on its tile for some days, and the planned buildings change
// the tiles from day to day, so a thing fits only a tile that takes it on each
// of its days. With no days, only the fixed buildings change the tiles.
export interface IPlacementDays extends IDaySpan {
  buildings: readonly IPlannedBuilding[];
}

function getTileFlags(
  map: IFarmMap,
  x: number,
  y: number,
  days?: IPlacementDays,
): ITileFlagsOverDays | undefined {
  if (!isOnMap(map, x, y)) {
    return undefined;
  }

  if (days === undefined) {
    const flags = getPlacementFlags(map)[y * map.width + x];

    return { onEveryDay: flags, onSomeDay: flags };
  }

  return getTileFlagsOverDays(map, days.buildings, { x, y }, days);
}

function hasFlags(flags: number, wanted: number) {
  return (flags & wanted) === wanted;
}

function isSprinkler({ equipmentId, skin }: TPlacedEquipment) {
  return getItemSkin(equipmentId, skin)?.waterRange !== undefined;
}

function isOnBuilding(
  map: IFarmMap,
  x: number,
  y: number,
  days?: IPlacementDays,
) {
  return (
    isOnDefaultBuilding(map, x, y) ||
    (days !== undefined && isOnPlannedBuilding(days.buildings, x, y, days))
  );
}

// A building stops the player only on the solid tiles of its collision map
// (Building.isTilePassable), not on all of its footprint, such as the open
// tile of the Pet Bowl. With no days, only the fixed buildings stand.
function isOnSolidBuildingTile(
  map: IFarmMap,
  x: number,
  y: number,
  days?: IPlacementDays,
) {
  return [
    ...getDefaultBuildings(map),
    ...(days === undefined ? [] : getPlacedBuildingsOver(days.buildings, days)),
  ].some((placedBuilding) => isSolidBuildingTile(placedBuilding, x, y));
}

// The game plants a seed like a floor, as an item that the player can walk
// over, so a tile that stops solid items can still take a seed.
export function canPlantAt(
  map: IFarmMap,
  x: number,
  y: number,
  days?: IPlacementDays,
) {
  const flags = getTileFlags(map, x, y, days);
  const { floorable, tillable } = map.ruleFlags;

  return (
    flags !== undefined && hasFlags(flags.onEveryDay, tillable | floorable)
  );
}

// The game makes a giant crop from the crops on each tile of its footprint
// (Crop.TryGrowGiantCrop), so each tile takes a seed, and the export marks
// the tiles of its rule.
export function canPlaceGiantCropAt(
  map: IFarmMap,
  giantCropId: string,
  { x, y }: IFarmTile,
  days?: IPlacementDays,
) {
  const flags = getTileFlags(map, x, y, days);
  const wanted = map.ruleFlags[giantCrops[giantCropId].tileRule];

  return (
    flags !== undefined &&
    hasFlags(flags.onEveryDay, wanted) &&
    canPlantAt(map, x, y, days)
  );
}

// The game puts a sapling down like a floor, and then checks the map tile
// properties that the export wrote to the sapling rows. The export reads the
// map with no buildings on it, and the game refuses a building tile. A floor
// can go on a blocked tile such as the mailbox, but a sapling cannot.
export function canPlantSaplingAt(
  map: IFarmMap,
  x: number,
  y: number,
  days?: IPlacementDays,
) {
  const flags = getTileFlags(map, x, y, days);
  const { blocked, floorable } = map.ruleFlags;

  return (
    flags !== undefined &&
    hasFlags(flags.onEveryDay, floorable) &&
    !hasFlags(flags.onSomeDay, blocked) &&
    map.saplings[y * map.width + x] === saplingTile &&
    !isOnBuilding(map, x, y, days)
  );
}

// The export writes the tiles that take a wild tree seed on the bare map
// (Object.canPlaceWildTreeSeed), so the rule still needs the buildings, as for
// a sapling. The seed also goes on tilled soil, which the plan has only under
// a crop, and a crop is in the way.
export function canPlantWildTreeAt(
  map: IFarmMap,
  x: number,
  y: number,
  days?: IPlacementDays,
) {
  const flags = getTileFlags(map, x, y, days);
  const { blocked, wildTreeSeed } = map.ruleFlags;

  return (
    flags !== undefined &&
    hasFlags(flags.onEveryDay, wildTreeSeed) &&
    !hasFlags(flags.onSomeDay, blocked) &&
    !isOnBuilding(map, x, y, days)
  );
}

export function canWaterAt(
  map: IFarmMap,
  x: number,
  y: number,
  days?: IPlacementDays,
) {
  const flags = getTileFlags(map, x, y, days);

  return (
    flags !== undefined &&
    canPlantAt(map, x, y, days) &&
    !hasFlags(flags.onSomeDay, map.ruleFlags.noSprinklers)
  );
}

// The game puts grass on ground that the player walks over, as a floor, and on
// the tiles of a building that the player walks over. The plan has tilled
// soil only under a crop, and a crop does not share its tile with grass
// (tileSharing), so the soil rule needs no check here.
function canGrowGrassAt(
  map: IFarmMap,
  x: number,
  y: number,
  flags: ITileFlagsOverDays,
  days?: IPlacementDays,
) {
  const { onPassableBuildingTiles, tileRule } = grass.placement;
  const isOnBuildingInTheWay = onPassableBuildingTiles
    ? isOnSolidBuildingTile(map, x, y, days)
    : isOnBuilding(map, x, y, days);

  return (
    hasFlags(flags.onEveryDay, map.ruleFlags[tileRule]) && !isOnBuildingInTheWay
  );
}

// x and y are 1 tile of the box of the equipment. A held-only object and a
// tapper go only in a holder (holders), and a crab pot only on water
// (crabPots).
export function canInstallAt(
  map: IFarmMap,
  equipment: TPlacedEquipment,
  x: number,
  y: number,
  days?: IPlacementDays,
) {
  const flags = getTileFlags(map, x, y, days);

  if (
    flags === undefined ||
    isHeldOnlyItem(equipment.equipmentId) ||
    isTapper(equipment)
  ) {
    return false;
  }

  const { blocked, crabPot, floorable, noSprinklers } = map.ruleFlags;

  if (isCrabPot(equipment)) {
    return hasFlags(flags.onEveryDay, crabPot);
  }

  if (isFurnitureItem(equipment.equipmentId)) {
    return canPlaceFurnitureOn(map, equipment, { x, y }, flags);
  }

  if (isFloorItem(equipment.equipmentId)) {
    return hasFlags(flags.onEveryDay, floorable);
  }

  if (isGrassItem(equipment.equipmentId)) {
    return canGrowGrassAt(map, x, y, flags, days);
  }

  if (hasFlags(flags.onSomeDay, blocked)) {
    return false;
  }

  return !isSprinkler(equipment) || !hasFlags(flags.onSomeDay, noSprinklers);
}

export function canBuildAt(
  map: IFarmMap,
  x: number,
  y: number,
  days: IPlacementDays,
) {
  const flags = getTileFlags(map, x, y, days);

  return (
    flags !== undefined && hasFlags(flags.onEveryDay, map.ruleFlags.buildable)
  );
}

// The flags have no walkable flag, and the blocked flag is no help, because
// NoFurniture stops solid items but not the player. The export reads the floor
// rule of the bare map with the game's passable check (isTilePassable), so a
// tile that takes a floor on the bare map is ground that the player can walk
// on.
export function canWalkAt(
  map: IFarmMap,
  x: number,
  y: number,
  days: IPlacementDays,
) {
  return (
    hasFlags(flagsAt(map, x, y), map.ruleFlags.floorable) &&
    !isOnSolidBuildingTile(map, x, y, days)
  );
}
