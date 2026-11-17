import { getShirtFront } from "./clothesPieces";
import { getItemSkin } from "./items";
import { getClothesColour } from "./mannequinClothes";
import type { TRgb } from "./prismaticColour";
import { getPrismaticSource, getTintedSource } from "./prismaticSprites";
import type { ISpriteSource } from "./spriteCopies";

type TSkinnedThing = Pick<IInstalledEquipment, "dye" | "equipmentId" | "skin">;

const isOwnColour = (own: TRgba | undefined, colour: TRgb) =>
  own !== undefined && colour.every((channel, index) => channel === own[index]);

// The skin icon is already in the colour of no dye, so only another colour
// draws again, from the shirt mask or the pants icon, which have no colour
// (SV › Objects.Clothing.drawInMenu).
export function getIconSources(
  image: CanvasImageSource,
  thing: TSkinnedThing,
  icon: TSpriteRect,
  time?: number,
): ISpriteSource[] {
  const itemSkin = getItemSkin(thing.equipmentId, thing.skin);
  const shirt = itemSkin?.shirt;
  const pants = itemSkin?.pants;

  if (shirt === undefined && pants === undefined) {
    return [getPrismaticSource(image, thing, icon, time)];
  }

  const colour = getClothesColour(thing, time);

  if (colour === undefined || isOwnColour(itemSkin?.colour, colour)) {
    return [{ image, sprite: icon }];
  }

  if (shirt !== undefined) {
    const { mask, plain } = getShirtFront(shirt);

    return [{ image, sprite: plain }, getTintedSource(image, mask, colour)];
  }

  return pants === undefined
    ? [{ image, sprite: icon }]
    : [getTintedSource(image, pants.icon, colour)];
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
