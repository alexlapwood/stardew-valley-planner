import { getDefaultSkin, getItemSkin } from "./items";

type TPlacedEquipment = Pick<IInstalledEquipment, "equipmentId" | "skin">;

// The export marks the tiles of the bare map where the game takes a crab pot:
// water with no Passable tile on it, and water on both sides of it, across or
// down (SV › Objects.CrabPot.IsValidCrabPotLocationTile). A thing on the tile
// still refuses it, as an object on the tile does in the game (tileSharing).
// No other thing goes on water, so the crab pot is alone on those tiles.
export function isCrabPot({ equipmentId, skin }: TPlacedEquipment) {
  return getItemSkin(equipmentId, skin)?.crabPot === true;
}

export function isCrabPotInHand(item: ISelectedItem | undefined) {
  return (
    item?.type === "equipment" &&
    isCrabPot({
      equipmentId: item.id,
      skin: item.skin ?? getDefaultSkin(item.id),
    })
  );
}
