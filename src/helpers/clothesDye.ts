import { getDyeRgb, getDyeSliders, type IDyeSliders } from "./dyePots";
import { getItemSkin } from "./items";
import type { TRgb } from "./prismaticColour";

type TSkinnedThing = Pick<IInstalledEquipment, "equipmentId" | "skin">;

const maxByte = 255;
const white: TRgb = [maxByte, maxByte, maxByte];

// A prismatic piece takes the colour of the time, so a dye does not show on it.
export function isDyeable({ equipmentId, skin }: TSkinnedThing) {
  const itemSkin = getItemSkin(equipmentId, skin);

  return itemSkin?.dyeable === true && itemSkin.prismatic !== true;
}

export const toDyeColor = ([red, green, blue]: TRgb): IDyeColor => ({
  blue,
  green,
  red,
});

export const fromDyeColor = ({ blue, green, red }: IDyeColor): TRgb => [
  red,
  green,
  blue,
];

// "No dye" keeps the sliders where the user put them, so that a dye comes back
// as it was.
export interface IDyeChoice {
  isDyed: boolean;
  sliders: IDyeSliders;
}

export const getHandDye = (choice: IDyeChoice | undefined) =>
  choice?.isDyed === true ? toDyeColor(getDyeRgb(choice.sliders)) : undefined;

export function chooseDye(
  choice: IDyeChoice | undefined,
  sliders: IDyeSliders | undefined,
): IDyeChoice | undefined {
  if (sliders !== undefined) {
    return { isDyed: true, sliders };
  }

  return choice === undefined ? undefined : { ...choice, isDyed: false };
}

export function getUndyedSliders(thing: TSkinnedThing): IDyeSliders {
  const colour = getItemSkin(thing.equipmentId, thing.skin)?.colour;

  return getDyeSliders(
    colour === undefined ? white : [colour[0], colour[1], colour[2]],
  );
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isByte = (value: unknown): value is number =>
  typeof value === "number" &&
  Number.isInteger(value) &&
  value >= 0 &&
  value <= maxByte;

export function readDye(
  thing: TSkinnedThing,
  dye: unknown,
): IDyeColor | undefined {
  if (!isDyeable(thing) || !isRecord(dye)) {
    return undefined;
  }

  const { blue, green, red } = dye;

  return isByte(blue) && isByte(green) && isByte(red)
    ? { blue, green, red }
    : undefined;
}
