import { getItem, getItemSkin } from "./items";

type TDisplayKind = "bigCraftable" | "furniture" | "hat" | "object" | "ring";

export interface IDisplayBox {
  height: number;
  width: number;
  x: number;
  y: number;
}

// A sign draws the icon of the item, as a menu does, and a copy of it behind
// it (renderSign), but not for a big craftable.
export interface ISignDisplay {
  back?: IDisplayBox;
  front: IDisplayBox;
  sprite: TSpriteRect;
}

interface ISignPlaces {
  back?: IPixelOffset;
  front: IPixelOffset;
}

const screenPixels = 4;
const tileSize = 16;
const menuCentre = 32;
const signScale = 0.75;
const hatMenuScale = 0.75;
const noMenuOffset: TPixelOffset = [0, 0];

// The places where SV › Objects.Sign.draw draws the item, in screen pixels
// from the top-left of the tile of the sign.
export const signPlaces: Record<TDisplayKind, ISignPlaces> = {
  bigCraftable: { front: { x: 0, y: -40 } },
  furniture: { back: { x: 0, y: -36 }, front: { x: 0, y: -40 } },
  hat: { back: { x: 1, y: -36 }, front: { x: 1, y: -40 } },
  object: { back: { x: 1, y: -37 }, front: { x: 1, y: -40 } },
  ring: { back: { x: -1, y: -36 }, front: { x: -1, y: -40 } },
};

const displayKinds: readonly TDisplayKind[] = [
  "bigCraftable",
  "furniture",
  "hat",
  "object",
  "ring",
];

// A fence and a floor are objects in the hand of the player, and a sign
// shows a tool, a weapon or clothes as an object
// (SV › Objects.Sign.checkForAction).
function getDisplayKind(equipmentId: string): TDisplayKind {
  const kind = getItem(equipmentId)?.kind;

  return displayKinds.find((displayKind) => displayKind === kind) ?? "object";
}

// SV › Objects.Furniture.getScaleSize, from the size of the front look in
// whole tiles.
function getFurnitureMenuScale([, , width, height]: TSpriteRect) {
  const tilesWide = Math.floor(width / tileSize);
  const tilesHigh = Math.floor(height / tileSize);

  if (tilesWide >= 7) {
    return 0.5;
  }

  if (tilesWide >= 6) {
    return 0.66;
  }

  if (tilesWide >= 5) {
    return 0.75;
  }

  if (tilesHigh >= 5) {
    return 0.8;
  }

  if (tilesHigh >= 3) {
    return 1;
  }

  if (tilesWide <= 2) {
    return 2;
  }

  return tilesWide <= 4 ? 1 : 0.1;
}

// The canvas pixels for each sprite pixel. Object.drawInMenu draws a big
// craftable at half the scale, Hat.drawInMenu draws a hat at 0.75 of the
// scale, and Furniture.drawInMenu draws 1 screen pixel for each sprite pixel
// at the scale of the piece.
function getSignScale(kind: TDisplayKind, icon: TSpriteRect) {
  if (kind === "object" || kind === "ring") {
    return signScale;
  }

  if (kind === "hat") {
    return signScale * hatMenuScale;
  }

  return kind === "bigCraftable"
    ? signScale / 2
    : (getFurnitureMenuScale(icon) * signScale) / screenPixels;
}

// drawInMenu puts the centre of the sprite 32 screen pixels to the right of
// and below its place. The canvas has 1 pixel for each sprite pixel, so the
// box goes on whole pixels.
function toBox(
  sign: IFarmTile,
  place: IPixelOffset,
  size: Pick<IDisplayBox, "height" | "width">,
  [offsetX, offsetY]: TPixelOffset,
): IDisplayBox {
  const centreX =
    sign.x * tileSize + (place.x + menuCentre) / screenPixels + offsetX;
  const centreY =
    sign.y * tileSize + (place.y + menuCentre) / screenPixels + offsetY;

  return {
    height: Math.round(size.height),
    width: Math.round(size.width),
    x: Math.round(centreX - size.width / 2),
    y: Math.round(centreY - size.height / 2),
  };
}

export function getSignDisplay(
  held: IInstalledEquipment,
  sign: IFarmTile,
): ISignDisplay | undefined {
  const itemSkin = getItemSkin(held.equipmentId, held.skin);

  if (itemSkin === undefined) {
    return undefined;
  }

  const { icon: sprite, menuOffset: offset = noMenuOffset } = itemSkin;
  const kind = getDisplayKind(held.equipmentId);
  const scale = getSignScale(kind, sprite);
  const size = { height: sprite[3] * scale, width: sprite[2] * scale };
  const { back, front } = signPlaces[kind];
  const display: ISignDisplay = {
    front: toBox(sign, front, size, offset),
    sprite,
  };

  return back === undefined
    ? display
    : { ...display, back: toBox(sign, back, size, offset) };
}
