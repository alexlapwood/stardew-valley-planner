import {
  getPlacementFlags,
  type ITileFlagsOverDays,
} from "./buildingTileRules";
import { isRugItem } from "./furniture";

type TPlacedEquipment = Pick<IInstalledEquipment, "equipmentId" | "skin">;

// The export asks the game's furniture check for each tile of the bare map
// (noFurniture), and the building tile rules do not change that flag. The game
// also refuses a piece on water and on a blocked tile. A building refuses a
// piece only on the tiles that its rules mark blocked, its solid tiles and its
// NoFurniture tiles, so a piece can go on an open tile of a building, such as
// the deck of the farmhouse, as an item can (Furniture.canBePlacedHere,
// GetAdditionalFurniturePlacementStatus, Building.isTilePassable).
function canPlaceFurnitureAt(map: IFarmMap, flags: number) {
  const { blocked, noFurniture, water } = map.ruleFlags;

  return (flags & (blocked | noFurniture | water)) === 0;
}

// A planned building can go on a rug, so the plan takes a rug on any tile of
// a planned building too (tileSharing). The fixed buildings stand from the
// first day, so a rug can only come after them, and their blocked tiles
// refuse it.
function getFurnitureFlags(
  map: IFarmMap,
  { equipmentId }: TPlacedEquipment,
  { x, y }: IFarmTile,
  { onSomeDay }: ITileFlagsOverDays,
) {
  return isRugItem(equipmentId)
    ? getPlacementFlags(map)[y * map.width + x]
    : onSomeDay;
}

export function canPlaceFurnitureOn(
  map: IFarmMap,
  piece: TPlacedEquipment,
  tile: IFarmTile,
  flags: ITileFlagsOverDays,
) {
  return canPlaceFurnitureAt(map, getFurnitureFlags(map, piece, tile, flags));
}
