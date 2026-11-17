import { fromDyeColor } from "./clothesDye";
import { isWornSlot, type TWornSlot } from "./heldSlots";
import { getItemSkin } from "./items";
import type { TRgb } from "./prismaticColour";
import { getPrismaticTint } from "./prismaticSprites";

type TSkinnedThing = Pick<IInstalledEquipment, "dye" | "equipmentId" | "skin">;

export type TOutfit = Partial<Record<TWornSlot, IInstalledEquipment>>;

export interface IDressedClothes {
  boots?: IItemBoots;
  pants?: { colour: TRgb; pants: IItemPants };
  shirt?: { colour: TRgb; shirt: IItemShirt };
}

const maxByte = 255;
const firstShoeKey = 3;

export function toOutfit(worn: readonly IInstalledEquipment[]): TOutfit {
  const outfit: TOutfit = {};

  worn.forEach((thing) => {
    if (isWornSlot(thing.slot)) {
      outfit[thing.slot] = thing;
    }
  });

  return outfit;
}

export const wearsClothes = ({ boots, pants, shirt }: TOutfit) =>
  boots !== undefined || pants !== undefined || shirt !== undefined;

const skinOf = (thing: TSkinnedThing | undefined) =>
  thing === undefined ? undefined : getItemSkin(thing.equipmentId, thing.skin);

export function getClothesColour(
  thing: TSkinnedThing | undefined,
  time?: number,
): TRgb | undefined {
  const itemSkin = skinOf(thing);

  if (itemSkin?.prismatic === true) {
    return getPrismaticTint(time);
  }

  if (thing?.dye !== undefined) {
    return fromDyeColor(thing.dye);
  }

  const colour = itemSkin?.colour;

  return colour === undefined ? undefined : [colour[0], colour[1], colour[2]];
}

export function dressClothes(outfit: TOutfit, time?: number) {
  const dressed: IDressedClothes = {};
  const shoes = skinOf(outfit.boots)?.boots;
  const pants = skinOf(outfit.pants)?.pants;
  const shirt = skinOf(outfit.shirt)?.shirt;
  const pantsColour = getClothesColour(outfit.pants, time);
  const shirtColour = getClothesColour(outfit.shirt, time);

  if (shoes !== undefined) {
    dressed.boots = shoes;
  }

  if (pants !== undefined && pantsColour !== undefined) {
    dressed.pants = { colour: pantsColour, pants };
  }

  if (shirt !== undefined && shirtColour !== undefined) {
    dressed.shirt = { colour: shirtColour, shirt };
  }

  return dressed;
}

// 32-bit floats cut to whole bytes, as in SV › Utility.MultiplyColor.
const float = Math.fround;

const multiplyChannel = (a: number, b: number) =>
  Math.trunc(float(float(float(a / maxByte) * float(b / maxByte)) * maxByte));

export function multiplyColour(
  [red, green, blue, alpha]: TRgba,
  [byRed, byGreen, byBlue]: TRgb,
): TRgba {
  return [
    multiplyChannel(red, byRed),
    multiplyChannel(green, byGreen),
    multiplyChannel(blue, byBlue),
    multiplyChannel(alpha, maxByte),
  ];
}

export function getKeyColours(
  keyColours: readonly TRgba[],
  { boots, shirt }: IDressedClothes,
): TRgba[] {
  const colours = [...keyColours];

  shirt?.shirt.sleeves?.forEach(({ colour, dye }, key) => {
    colours[key] = dye === true ? multiplyColour(colour, shirt.colour) : colour;
  });
  boots?.shoes.forEach((colour, index) => {
    colours[firstShoeKey + index] = colour;
  });

  return colours;
}

export const isShoeKey = ([, , key]: TKeyPixel) => key >= firstShoeKey;
