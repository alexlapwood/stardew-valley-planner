import { keepsFloorAt, takesGrassAt, takesItemsAt } from "./buildingTileRules";
import {
  getStartDay,
  isBuilding,
  isBushThing,
  isFloorThing,
  isGiantCropThing,
  isGrassThing,
  isHeldThing,
  isRugThing,
  type TPlanThing,
} from "./planThings";

const isInSameSlot = (a: TPlanThing, b: TPlanThing) =>
  isHeldThing(a) && isHeldThing(b) && a.slot === b.slot;

const isGroundCover = (thing: TPlanThing) =>
  isFloorThing(thing) || isGrassThing(thing);

function takesItemOn(building: TPlanThing, item: TPlanThing, tile: IFarmTile) {
  return (
    isBuilding(building) &&
    !isBuilding(item) &&
    item.type === "equipment" &&
    takesItemsAt(building, tile)
  );
}

// A giant crop is a resource clump and a bush a terrain feature that the
// player cannot walk through, and both block all the things that the game
// puts on a tile (GameLocation.IsTileOccupiedBy, Bush.isPassable), so they
// share no tile. The game puts each thing on a rug, or a rug under it, in 1
// click order at least, but never a rug on a rug, and the plan takes both
// click orders. A floor stays under an item, and under a building whose tile
// rules keep the floor on the tile, which the Well does not. Grass stays
// under an item too, and goes on a tile of a building that the player walks
// over, but never on a floor, on soil or under a tree
// (Object.placementAction). An item or a piece of furniture stays on a tile
// of a building that takes items. A held thing is off the ground, on its
// holder, so it shares the tile with all but the thing in its slot, and its
// holder ends it (tileCuts). Nothing else shares a tile.
export function canShareTile(a: TPlanThing, b: TPlanThing, tile: IFarmTile) {
  if (
    isGiantCropThing(a) ||
    isGiantCropThing(b) ||
    isBushThing(a) ||
    isBushThing(b)
  ) {
    return false;
  }

  if (isHeldThing(a) || isHeldThing(b)) {
    return !isInSameSlot(a, b);
  }

  if (isRugThing(a) || isRugThing(b)) {
    return isRugThing(a) !== isRugThing(b);
  }

  if (isGroundCover(a) && isGroundCover(b)) {
    return false;
  }

  if (isFloorThing(a) || isFloorThing(b)) {
    const other = isFloorThing(a) ? b : a;

    return isBuilding(other)
      ? keepsFloorAt(other, tile)
      : other.type === "equipment";
  }

  if (isGrassThing(a) || isGrassThing(b)) {
    const other = isGrassThing(a) ? b : a;

    return isBuilding(other)
      ? takesGrassAt(other, tile)
      : other.type === "equipment";
  }

  return takesItemOn(a, b, tile) || takesItemOn(b, a, tile);
}

// The game cuts the grass on all the tiles of a new building, also on the
// tiles that take grass later (GameLocation.buildStructure).
export function isCutBy(grass: TPlanThing, building: TPlanThing) {
  return isGrassThing(grass) && isBuilding(building);
}

// A building takes the floors off the tiles where it keeps none, and cuts the
// grass (GameLocation.buildStructure), so they are not in its way. A building
// is in the way of new grass of its order day, because it cuts that grass on
// that day (endRules).
export function isInTheWayOf(
  old: TPlanThing,
  thing: TPlanThing,
  tile: IFarmTile,
) {
  if (isBuilding(thing) && isGroundCover(old)) {
    return false;
  }

  return (
    !canShareTile(old, thing, tile) ||
    (isCutBy(thing, old) && getStartDay(old) === getStartDay(thing))
  );
}
