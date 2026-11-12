import { getItemSkin } from "./items";
import { getMannequinTurn } from "./mannequinLook";

const tileSize = 16;

// SV › Objects.Mannequin.draw draws the hat at the full scale, in the look and
// at the place that the turn of the mannequin gives. The mannequin stands as
// an item does, with the bottom of its sprite on its tile (drawSpriteOnTile).
// As on Rarecrow #126, a Prismatic hat draws in the colour of the time
// (prismaticSprites). The offsets are from the top-left pixel of the canvas.
export function getMannequinHatPieces(
  hat: IInstalledEquipment,
  mannequin: IInstalledEquipment,
): ISpritePiece[] {
  const front = getItemSkin(hat.equipmentId, hat.skin)?.icon;
  const look = getMannequinTurn(mannequin);

  if (front === undefined || look?.hat === undefined) {
    return [];
  }

  const [x, y, width, height] = front;
  const [, , bodyWidth, bodyHeight] = look.sprite;
  const {
    look: row,
    offset: [dx, dy],
  } = look.hat;

  return [
    {
      offset: {
        x: Math.round(mannequin.x * tileSize + (tileSize - bodyWidth) / 2 + dx),
        y: Math.round(mannequin.y * tileSize + tileSize - bodyHeight + dy),
      },
      sprite: [x, y + row * height, width, height],
    },
  ];
}

// SV › FarmerRenderer.draw draws the arms of the stand-in farmer over the hat,
// but under it when the mannequin faces away. The sprite of the turn has the
// arms in it too, so they draw again only over a hat.
export function getMannequinArmsPieces(
  mannequin: IInstalledEquipment,
): ISpritePiece[] {
  const arms = getMannequinTurn(mannequin)?.arms;

  if (arms === undefined) {
    return [];
  }

  const [, , width, height] = arms;

  return [
    {
      offset: {
        x: mannequin.x * tileSize + (tileSize - width) / 2,
        y: mannequin.y * tileSize + tileSize - height,
      },
      sprite: arms,
    },
  ];
}
