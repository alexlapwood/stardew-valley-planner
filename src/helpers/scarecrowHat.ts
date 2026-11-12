import { getItemSkin } from "./items";

const tileSize = 16;
const hatFromSprite: IPixelOffset = { x: -3, y: -6 };

// SV › Object.draw draws the hat of Rarecrow #126 at the full scale, with the
// top-left corner of the front of the hat 3 pixels to the left of and 6 pixels
// above the top-left corner of the sprite of the scarecrow. The scarecrow
// stands as an item does, with the bottom of its sprite on its tile
// (drawSpriteOnTile). A Prismatic hat draws in the colour of the time
// (prismaticSprites). The offsets are from the top-left pixel of the canvas.
export function getScarecrowHatPieces(
  hat: IInstalledEquipment,
  scarecrow: IInstalledEquipment,
): ISpritePiece[] {
  const sprite = getItemSkin(hat.equipmentId, hat.skin)?.icon;
  const body = getItemSkin(scarecrow.equipmentId, scarecrow.skin)?.sprite;

  if (sprite === undefined || body === undefined) {
    return [];
  }

  const [, , width, height] = body;

  return [
    {
      offset: {
        x: Math.round(
          scarecrow.x * tileSize + (tileSize - width) / 2 + hatFromSprite.x,
        ),
        y: Math.round(
          scarecrow.y * tileSize + tileSize - height + hatFromSprite.y,
        ),
      },
      sprite,
    },
  ];
}
