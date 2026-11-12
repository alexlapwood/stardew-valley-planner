import { keepFontCharacters } from "./bitmapFont";
import { isEquipmentHereToday } from "./farm";
import { getEquipmentOn } from "./furniture";
import { getItemSkin, getSkinSprite } from "./items";

// The text box of a Text Sign takes 60 letters, and the sign keeps the text
// with no spaces at its ends (SV › Object.CheckForActionOnTextSign).
export const signTextLimit = 60;

type TSignThing = Pick<IInstalledEquipment, "equipmentId" | "skin">;

export function isTextSign({ equipmentId, skin }: TSignThing) {
  return getItemSkin(equipmentId, skin)?.textSprite !== undefined;
}

// Empty text is no text, as the game shows the empty sign for it. The text
// field draws the text with the bitmap font, so the text keeps only the
// characters of the font, also in a file made by hand.
export function cleanSignText(text: unknown) {
  if (typeof text !== "string") {
    return undefined;
  }

  const kept = keepFontCharacters(text).slice(0, signTextLimit).trim();

  return kept === "" ? undefined : kept;
}

export function getSignText(equipmentId: string, skin: string, text: unknown) {
  return isTextSign({ equipmentId, skin }) ? cleanSignText(text) : undefined;
}

// A placed Text Sign shows the empty sign until it has text
// (SV › Object.placementAction, CheckForActionOnTextSign).
export function getEquipmentSprite(
  { equipmentId, skin, text }: IInstalledEquipment,
  season: string,
) {
  const itemSkin = getItemSkin(equipmentId, skin);

  if (itemSkin === undefined) {
    return undefined;
  }

  return text !== undefined && itemSkin.textSprite !== undefined
    ? itemSkin.textSprite
    : getSkinSprite(itemSkin, season);
}

// The game shows the text of a Text Sign when the cursor is on it
// (SV › Object.draw). A held Text Sign has no text. currentEquipment is the
// equipment as it shows.
export function findSignTextOn(
  currentEquipment: IFarmEquipment,
  tile: IFarmTile,
  date: number,
) {
  return getEquipmentOn(currentEquipment, tile).find(
    (installed) =>
      installed.slot === undefined &&
      installed.text !== undefined &&
      isEquipmentHereToday(installed, date),
  )?.text;
}
