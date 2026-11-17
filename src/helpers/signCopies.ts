import { type ISignDisplay, signPlaces } from "./displayedItems";
import { getItem, getItemSkin, isHatItem } from "./items";
import { getPlantPieces } from "./plantParts";

const tileSize = 16;
const screenPixels = 4;
const menuCentre = 32;
const signScale = 0.75;

// SV › Objects.RandomizedPlantFurniture.getScaleSize, and DrawFurniture draws
// each part from the middle of the top of the bottom part.
const plantMenuScale = 1.5;
const plantOrigin: IPixelOffset = { x: 8, y: 0 };

// A sign shows a copy of the item in hand (SV › Objects.Sign.checkForAction).
// A chest has no copy of its own, so its copy is a plain object of the same
// item, with no colour (Item.getOne, Object.GetOneNew). The plain look is the
// first skin of the item that is the same game item.
export function getSignCopy(held: IInstalledEquipment): IInstalledEquipment {
  const item = getItem(held.equipmentId);
  const { itemId } = item?.skins[held.skin] ?? {};
  const plain = item?.skinOrder.find(
    (skin) => item.skins[skin]?.itemId === itemId,
  );

  return plain === undefined ? held : { ...held, skin: plain };
}

// A flavoured object and a plant draw in their own colours, and a Prismatic
// hat in the colour of the time, not in the black that a sign gives the copy
// behind them, so that copy is faint (SV › Objects.Sign.draw,
// ColoredObject.drawInMenu, RandomizedPlantFurniture.DrawFurniture,
// Hat.drawInMenu). Prismatic clothes take the black (Clothing.drawInMenu).
export function hasFaintBack({ equipmentId, skin }: IInstalledEquipment) {
  const itemSkin = getItemSkin(equipmentId, skin);

  return (
    itemSkin?.flavoured === true ||
    itemSkin?.plantParts !== undefined ||
    (itemSkin?.prismatic === true && isHatItem(equipmentId))
  );
}

function toPieceBox(
  sign: IFarmTile,
  place: IPixelOffset,
  { offset, sprite: [, , width, height] }: ISpritePiece,
) {
  const scale = (plantMenuScale * signScale) / screenPixels;
  const left = sign.x * tileSize + (place.x + menuCentre) / screenPixels;
  const top = sign.y * tileSize + (place.y + menuCentre) / screenPixels;

  return {
    height: Math.round(height * scale),
    width: Math.round(width * scale),
    x: Math.round(left + (offset.x - plantOrigin.x) * scale),
    y: Math.round(top + (offset.y - plantOrigin.y) * scale),
  };
}

// A plant draws its own parts at its own scale, from the middle of the box of
// the menu down, so most of the plant is above the middle
// (SV › Objects.RandomizedPlantFurniture.drawInMenu). The canvas has 1 pixel
// for each sprite pixel, so each part goes in a box of whole pixels.
export function getSignPlantDisplays(
  held: IInstalledEquipment,
  sign: IFarmTile,
): ISignDisplay[] | undefined {
  const plantParts = getItemSkin(held.equipmentId, held.skin)?.plantParts;
  const { back, front } = signPlaces.furniture;

  return plantParts === undefined || back === undefined
    ? undefined
    : getPlantPieces(plantParts, held.parts).map((piece) => ({
        back: toPieceBox(sign, back, piece),
        front: toPieceBox(sign, front, piece),
        sprite: piece.sprite,
      }));
}
