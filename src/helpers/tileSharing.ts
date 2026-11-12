import { keepsFloorAt, takesItemsAt } from "./buildingTileRules";
import {
  isBuilding,
  isFloorThing,
  isHeldThing,
  isRugThing,
  type TPlanThing,
} from "./planThings";

const isInSameSlot = (a: TPlanThing, b: TPlanThing) =>
  isHeldThing(a) && isHeldThing(b) && a.slot === b.slot;

function takesItemOn(building: TPlanThing, item: TPlanThing, tile: IFarmTile) {
  return (
    isBuilding(building) &&
    !isBuilding(item) &&
    item.type === "equipment" &&
    takesItemsAt(building, tile)
  );
}

// The game puts each thing on a rug, or a rug under it, in 1 click order at
// least, but never a rug on a rug, and the plan takes both click orders. A
// floor stays under an item, and under a building whose tile rules keep the
// floor on the tile, which the Well does not. An item or a piece of furniture
// stays on a tile of a building that takes items. A held thing is off the
// ground, on its holder, so it shares the tile with all but the thing in its
// slot, and its holder ends it (tileCuts). Nothing else shares a tile.
export function canShareTile(a: TPlanThing, b: TPlanThing, tile: IFarmTile) {
  if (isHeldThing(a) || isHeldThing(b)) {
    return !isInSameSlot(a, b);
  }

  if (isRugThing(a) || isRugThing(b)) {
    return isRugThing(a) !== isRugThing(b);
  }

  if (isFloorThing(a) && isFloorThing(b)) {
    return false;
  }

  if (isFloorThing(a) || isFloorThing(b)) {
    const other = isFloorThing(a) ? b : a;

    return isBuilding(other)
      ? keepsFloorAt(other, tile)
      : other.type === "equipment";
  }

  return takesItemOn(a, b, tile) || takesItemOn(b, a, tile);
}

// A building takes the floors off the tiles where it keeps none
// (GameLocation.buildStructure), so they are not in its way.
export function isInTheWayOf(
  old: TPlanThing,
  thing: TPlanThing,
  tile: IFarmTile,
) {
  return (
    !canShareTile(old, thing, tile) && !(isFloorThing(old) && isBuilding(thing))
  );
}
