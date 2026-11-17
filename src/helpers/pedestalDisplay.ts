import { getItem, getItemSkin } from "./items";

export interface IPedestalDisplay {
  object: ISpritePiece;
  shadow?: ISpritePiece;
}

const screenPixels = 4;
const tileScreenPixels = 64;
const pedestalRaise = 0.2;
const shadowCentre: IPixelOffset = { x: 32, y: 55 };

// SV › Objects.ItemPedestal.draw draws the object with Object.draw 1.2 tiles
// above the tile of the pedestal, a big craftable 1 tile higher, and cuts the
// place to whole screen pixels. Object.draw draws 1 sprite pixel for each
// canvas pixel, with a shadow under a small object.
export function getPedestalDisplay(
  held: IInstalledEquipment,
  pedestal: IInstalledEquipment,
): IPedestalDisplay | undefined {
  const sprite = getItemSkin(held.equipmentId, held.skin)?.icon;

  if (sprite === undefined) {
    return undefined;
  }

  const isBig = getItem(held.equipmentId)?.kind === "bigCraftable";
  const screenX = pedestal.x * tileScreenPixels;
  const screenY =
    Math.trunc(
      (pedestal.y - (isBig ? 1 : 0) - pedestalRaise) * tileScreenPixels,
    ) - tileScreenPixels;
  const object: ISpritePiece = {
    offset: {
      x: Math.round(screenX / screenPixels),
      y: Math.round(screenY / screenPixels),
    },
    sprite,
  };
  const shadow = getItemSkin(pedestal.equipmentId, pedestal.skin)?.pedestal
    ?.heldShadow;

  if (isBig || shadow === undefined) {
    return { object };
  }

  const [, , shadowWidth, shadowHeight] = shadow;

  return {
    object,
    shadow: {
      offset: {
        x: Math.round(
          (screenX + shadowCentre.x) / screenPixels -
            Math.floor(shadowWidth / 2),
        ),
        y: Math.round(
          (screenY + shadowCentre.y) / screenPixels -
            Math.floor(shadowHeight / 2),
        ),
      },
      sprite: shadow,
    },
  };
}
