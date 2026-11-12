import { items } from "../data/game/items.json";
import { getItemSkin } from "./items";

type TSkinned = Pick<IInstalledEquipment, "equipmentId" | "skin">;

const tileSize = 16;

const partItemIds = new Set(
  Object.values(items).flatMap((item) =>
    item.skinOrder.flatMap((skin) =>
      Object.keys(item.skins[skin]?.sprinkler?.parts ?? {}),
    ),
  ),
);

const getItemId = ({ equipmentId, skin }: TSkinned) =>
  getItemSkin(equipmentId, skin)?.itemId;

export const getSprinkler = ({ equipmentId, skin }: TSkinned) =>
  getItemSkin(equipmentId, skin)?.sprinkler;

// Each sprinkler of the game takes the same parts.
export function isSprinklerPart(thing: TSkinned) {
  const itemId = getItemId(thing);

  return itemId !== undefined && partItemIds.has(itemId);
}

export function getSprinklerPart(sprinkler: TSkinned, part: TSkinned) {
  const itemId = getItemId(part);

  return itemId === undefined
    ? undefined
    : getSprinkler(sprinkler)?.parts[itemId];
}

// held are the things that the sprinkler holds on a day, in all its slots.
export function findPart(
  sprinkler: TSkinned,
  held: readonly IInstalledEquipment[],
) {
  for (const thing of held) {
    const part = getSprinklerPart(sprinkler, thing);

    if (part !== undefined) {
      return part;
    }
  }

  return undefined;
}

export const getWaterRange = (
  sprinkler: TSkinned,
  part: ISprinklerPart | undefined,
) =>
  part?.waterRange ??
  getItemSkin(sprinkler.equipmentId, sprinkler.skin)?.waterRange;

// The canvas has 1 pixel for each sprite pixel, so the part goes on whole
// pixels.
export const getPartPiece = (
  { offset: [dx, dy], sprite }: ISprinklerPart,
  { x, y }: IFarmTile,
): ISpritePiece => ({
  offset: {
    x: Math.round(x * tileSize + dx),
    y: Math.round(y * tileSize + dy),
  },
  sprite,
});

export const getSprinklerTorch = (
  sprinkler: TSkinned,
  part: ISprinklerPart | undefined,
) => part?.torch ?? getSprinkler(sprinkler)?.torch;
