import { seasonNames } from "./date";

const noOffset: TPixelOffset = [0, 0];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isByte(value: unknown) {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= 255
  );
}

function isTint(value: unknown) {
  return Array.isArray(value) && value.length === 4 && value.every(isByte);
}

function isTile(value: unknown) {
  return (
    isRecord(value) && Number.isInteger(value.x) && Number.isInteger(value.y)
  );
}

function isOffset(value: unknown) {
  return (
    Array.isArray(value) && value.length === 2 && value.every(Number.isFinite)
  );
}

function isTileOffset(value: unknown) {
  return isRecord(value) && isTile(value) && isOffset(value.offset);
}

const isOptionalList = (value: unknown, isEntry: (entry: unknown) => boolean) =>
  value === undefined || (Array.isArray(value) && value.every(isEntry));

export function isFarmWater(value: unknown): value is IFarmWater {
  return (
    isRecord(value) &&
    isRecord(value.tints) &&
    seasonNames.every(
      (season) => isRecord(value.tints) && isTint(value.tints[season]),
    ) &&
    isOptionalList(value.hidden, isTile) &&
    isOptionalList(value.crabPotOffsets, isTileOffset)
  );
}

const offsetsByWater = new WeakMap<IFarmWater, Map<string, TPixelOffset>>();

function getCrabPotOffsets(water: IFarmWater) {
  let offsets = offsetsByWater.get(water);

  if (offsets === undefined) {
    offsets = new Map(
      (water.crabPotOffsets ?? []).map(({ offset, x, y }) => [
        `${x},${y}`,
        offset,
      ]),
    );
    offsetsByWater.set(water, offsets);
  }

  return offsets;
}

// The export lists only the tiles next to the shore, where the game moves a
// crab pot away from the land (SV › Objects.CrabPot.updateOffset).
export function getCrabPotOffset(water: IFarmWater, { x, y }: IFarmTile) {
  return getCrabPotOffsets(water).get(`${x},${y}`) ?? noOffset;
}
