import { getShirtFront } from "./clothesPieces";
import { getItemSkin } from "./items";
import { getClothesColour } from "./mannequinClothes";
import type { TRgb } from "./prismaticColour";
import { getPrismaticTintOf } from "./prismaticHats";

type TSkinnedThing = Pick<IInstalledEquipment, "dye" | "equipmentId" | "skin">;

// colour multiplies the pixels of the sprite.
export interface IIconPiece {
  colour?: TRgb;
  sprite: TSpriteRect;
}

const isOwnColour = (own: TRgba | undefined, colour: TRgb) =>
  own !== undefined && colour.every((channel, index) => channel === own[index]);

const piece = (sprite: TSpriteRect, colour?: TRgb): IIconPiece =>
  colour === undefined ? { sprite } : { colour, sprite };

// The skin icon is already in the colour of no dye, so only another colour
// draws again, from the shirt mask or the pants icon, which have no colour
// (SV › Objects.Clothing.drawInMenu).
export function getIconPieces(
  thing: TSkinnedThing,
  icon: TSpriteRect,
  time?: number,
): IIconPiece[] {
  const itemSkin = getItemSkin(thing.equipmentId, thing.skin);
  const shirt = itemSkin?.shirt;
  const pants = itemSkin?.pants;

  if (shirt === undefined && pants === undefined) {
    return [piece(icon, getPrismaticTintOf(thing, time))];
  }

  const colour = getClothesColour(thing, time);

  if (colour === undefined || isOwnColour(itemSkin?.colour, colour)) {
    return [piece(icon)];
  }

  if (shirt !== undefined) {
    const { mask, plain } = getShirtFront(shirt);

    return [piece(plain), piece(mask, colour)];
  }

  return pants === undefined ? [piece(icon)] : [piece(pants.icon, colour)];
}

// The game draws both shirt fronts in black, so the copy is darker where they
// overlap (SV › Objects.Sign.draw).
export function getBackSprites(
  thing: TSkinnedThing,
  icon: TSpriteRect,
): TSpriteRect[] {
  const shirt = getItemSkin(thing.equipmentId, thing.skin)?.shirt;

  if (shirt === undefined) {
    return [icon];
  }

  const { mask, plain } = getShirtFront(shirt);

  return [plain, mask];
}
