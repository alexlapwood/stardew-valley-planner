import { items } from "../data/game/items.json";
import { getBushKind, widestBush } from "./bushes";
import { getGiantCropSize, giantCropIds } from "./giantCrops";
import { getItem, getItemSkin } from "./items";

interface IBoxSize {
  height: number;
  width: number;
}

// The box and the sprite of a thing in its turn. A flipped look draws as the
// sprite mirrored.
export interface IFurnitureLook {
  flipped: boolean;
  size: IBoxSize;
  sprite?: TSpriteRect;
}

type TBoxedItem = Pick<IInstalledEquipment, "equipmentId" | "skin" | "turn">;

export interface ITileItems {
  currentCrops: IFarmCrops;
  currentEquipment: IFarmEquipment;
}

const unitBox: IBoxSize = { height: 1, width: 1 };

export function isFurnitureItem(itemId: string) {
  return getItem(itemId)?.kind === "furniture";
}

// A rug is the only piece of furniture that the player walks over, and other
// things go on it (tileSharing).
export function isRugItem(itemId: string) {
  const item = getItem(itemId);

  return (
    item?.kind === "furniture" &&
    item.skinOrder.every((skin) => item.skins[skin]?.passable === true)
  );
}

// A skin that does not turn has 1 look: its front.
export function getLookCount(equipmentId: string, skin: string) {
  return getItemSkin(equipmentId, skin)?.turns?.length ?? 1;
}

function findTurn(itemSkin: IItemSkin | undefined, turn: unknown) {
  return typeof turn === "number" && Number.isInteger(turn) && turn >= 1
    ? itemSkin?.turns?.at(turn)
    : undefined;
}

// The plan keeps a turn only for a look after the front.
export function isStoredTurn(
  equipmentId: string,
  skin: string,
  turn: unknown,
): turn is number {
  return findTurn(getItemSkin(equipmentId, skin), turn) !== undefined;
}

// A turn that the skin does not have shows the front, as the read of the plan
// makes it (equipmentData).
export function getFurnitureLook({
  equipmentId,
  skin,
  turn,
}: TBoxedItem): IFurnitureLook {
  const itemSkin = getItemSkin(equipmentId, skin);
  const look = findTurn(itemSkin, turn);

  return look === undefined
    ? {
        flipped: false,
        size: itemSkin?.size ?? unitBox,
        sprite: itemSkin?.sprite,
      }
    : { flipped: look.flipped === true, size: look.size, sprite: look.sprite };
}

// Only a piece of furniture has a box that is bigger than 1 tile.
export function getBoxSize(boxedItem: TBoxedItem): IBoxSize {
  return getFurnitureLook(boxedItem).size;
}

// A held thing is off the ground, on the top-left tile of its holder, where
// it takes only that tile, also when it is a big piece on a sign (holders).
function getFarmItemSize(farmItem: TFarmItem): IBoxSize {
  if (farmItem.type === "giantCrop") {
    return getGiantCropSize(farmItem.giantCropId);
  }

  if (farmItem.type === "bush") {
    return { height: 1, width: getBushKind(farmItem).width };
  }

  return farmItem.type === "equipment" && farmItem.slot === undefined
    ? getBoxSize(farmItem)
    : unitBox;
}

function getItemBox(farmItem: TFarmItem): IFarmSpot {
  const { height, width } = getFarmItemSize(farmItem);

  return { height, width, x: farmItem.x, y: farmItem.y };
}

// The plan keeps a thing on the top-left tile of its box.
export function getFarmItemTiles(farmItem: TFarmItem): IFarmTile[] {
  const { height, width, x, y } = getItemBox(farmItem);

  return Array.from({ length: height }, (_, dy) =>
    Array.from({ length: width }, (__, dx): IFarmTile => ({
      x: x + dx,
      y: y + dy,
    })),
  ).flat();
}

export function getBottomRow(farmItem: TFarmItem) {
  const { height, y } = getItemBox(farmItem);

  return y + height - 1;
}

function isInBox(farmItem: TFarmItem, tile: IFarmTile) {
  const { height, width, x, y } = getItemBox(farmItem);

  return (
    tile.x >= x && tile.x < x + width && tile.y >= y && tile.y < y + height
  );
}

const boxSizes = Object.values(items).flatMap(({ skinOrder, skins }) =>
  skinOrder.flatMap((skin) => [
    skins[skin]?.size ?? unitBox,
    ...(skins[skin]?.turns ?? []).map(({ size }) => size),
  ]),
);

const getLargestBox = (sizes: readonly IBoxSize[]) =>
  sizes.reduce(
    (box, { height, width }) => ({
      height: Math.max(box.height, height),
      width: Math.max(box.width, width),
    }),
    unitBox,
  );

const getOffsetsIn = ({ height, width }: IBoxSize) =>
  Array.from({ length: height }, (_, dy) =>
    Array.from({ length: width }, (__, dx): TTileOffset => [dx, dy]),
  ).flat();

// The front of a long table is wide and its turn is tall, so the search reads
// only the offsets that a box covers, not all of the largest box.
const boxOffsets = getOffsetsIn(getLargestBox(boxSizes)).filter(([dx, dy]) =>
  boxSizes.some(({ height, width }) => dx < width && dy < height),
);

const plantedOffsets = getOffsetsIn(
  getLargestBox([
    ...giantCropIds.map(getGiantCropSize),
    { height: 1, width: widestBush },
  ]),
).filter(([dx, dy]) => dx > 0 || dy > 0);

// A thing whose box covers the tile can be kept on a tile up and to the left
// of it, as far as the boxes go.
export function getEquipmentOn(
  currentEquipment: IFarmEquipment,
  tile: IFarmTile,
) {
  const found: IInstalledEquipment[] = [];

  for (const [dx, dy] of boxOffsets) {
    const kept = currentEquipment[tile.y - dy]?.[tile.x - dx] ?? [];

    found.push(...kept.filter((installed) => isInBox(installed, tile)));
  }

  return found;
}

// The plan keeps a giant crop and a bush on the top-left tile of the
// footprint, so they cover the tile from a tile up and to the left of it.
export function getPlantedOn(currentCrops: IFarmCrops, tile: IFarmTile) {
  const found: TPlantedItem[] = [...(currentCrops[tile.y]?.[tile.x] ?? [])];

  for (const [dx, dy] of plantedOffsets) {
    const kept = currentCrops[tile.y - dy]?.[tile.x - dx] ?? [];

    found.push(...kept.filter((planted) => isInBox(planted, tile)));
  }

  return found;
}

export function getFarmItemsOn(
  { currentCrops, currentEquipment }: ITileItems,
  tile: IFarmTile,
): TFarmItem[] {
  return [
    ...getPlantedOn(currentCrops, tile),
    ...getEquipmentOn(currentEquipment, tile),
  ];
}
