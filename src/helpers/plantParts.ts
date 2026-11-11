import { getItemSkin } from "./items";

type TPickPart = (slot: keyof IPlantPartIndexes, count: number) => number;

const firstParts: IPlantPartIndexes = { bottom: 0, middle: 0, top: 0 };

// SV › RandomizedPlantFurniture picks each part with an even chance.
export function pickPlantParts(
  parts: IPlantParts,
  pick: TPickPart,
): IPlantPartIndexes {
  return {
    bottom: pick("bottom", parts.bottom.length),
    middle: pick("middle", parts.middle.length),
    top: pick("top", parts.top.length),
  };
}

function isPartIndex(value: unknown) {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

// A number past the parts of the skin is kept, so the plant gets its look
// back when the data has the part again (getPlantPieces).
export function isStoredPlantParts(
  equipmentId: string,
  skin: string,
  value: unknown,
): value is IPlantPartIndexes {
  return (
    getItemSkin(equipmentId, skin)?.plantParts !== undefined &&
    typeof value === "object" &&
    value !== null &&
    "bottom" in value &&
    isPartIndex(value.bottom) &&
    "middle" in value &&
    isPartIndex(value.middle) &&
    "top" in value &&
    isPartIndex(value.top)
  );
}

function partAt(sprites: readonly TSpriteRect[], index: number) {
  return index < sprites.length ? sprites[index] : sprites[0];
}

function toPiece(sprite: TSpriteRect, [x, y]: TPixelOffset): ISpritePiece {
  return { offset: { x, y }, sprite };
}

// The middle and the top go over the bottom. A part that the skin does not
// have draws as the first part of its kind.
export function getPlantPieces(
  parts: IPlantParts,
  { bottom, middle, top }: IPlantPartIndexes = firstParts,
): ISpritePiece[] {
  return [
    toPiece(partAt(parts.bottom, bottom), parts.bottomOffset),
    toPiece(partAt(parts.middle, middle), parts.middleOffset),
    toPiece(partAt(parts.top, top), parts.topOffset),
  ];
}
