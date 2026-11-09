import { items } from "../data/game/items.json";
import { getItem, getItemSkin } from "./items";

interface IBoxSize {
  height: number;
  width: number;
}

type TBoxedItem = Pick<IInstalledEquipment, "equipmentId" | "skin">;

interface ITileItems {
  currentCrops: IFarmCrops;
  currentEquipment: IFarmEquipment;
}

const unitBox: IBoxSize = { height: 1, width: 1 };

export function isFurnitureItem(itemId: string) {
  return getItem(itemId)?.kind === "furniture";
}

// The player walks over a rug, and other things go on it, which the planner
// does not have yet, so the menu does not show the rugs.
export function isRugItem(itemId: string) {
  const item = getItem(itemId);

  return (
    item?.kind === "furniture" &&
    item.skinOrder.every((skin) => item.skins[skin]?.passable === true)
  );
}

// Only a piece of furniture has a box that is bigger than 1 tile.
export function getBoxSize({ equipmentId, skin }: TBoxedItem): IBoxSize {
  return getItemSkin(equipmentId, skin)?.size ?? unitBox;
}

function getItemBox(farmItem: TFarmItem): IFarmSpot {
  const { height, width } =
    farmItem.type === "equipment" ? getBoxSize(farmItem) : unitBox;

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

const largestBox = Object.values(items).reduce(
  (largest, { skinOrder, skins }) =>
    skinOrder.reduce((box, skin) => {
      const { height, width } = skins[skin]?.size ?? unitBox;

      return {
        height: Math.max(box.height, height),
        width: Math.max(box.width, width),
      };
    }, largest),
  unitBox,
);

// A thing whose box covers the tile can be kept on a tile up and to the left
// of it, as far as the largest box goes.
export function getEquipmentOn(
  currentEquipment: IFarmEquipment,
  tile: IFarmTile,
) {
  const found: IInstalledEquipment[] = [];

  for (let dy = 0; dy < largestBox.height; dy += 1) {
    for (let dx = 0; dx < largestBox.width; dx += 1) {
      const kept = currentEquipment[tile.y - dy]?.[tile.x - dx] ?? [];

      found.push(...kept.filter((installed) => isInBox(installed, tile)));
    }
  }

  return found;
}

export function getFarmItemsOn(
  { currentCrops, currentEquipment }: ITileItems,
  tile: IFarmTile,
): TFarmItem[] {
  return [
    ...(currentCrops[tile.y]?.[tile.x] ?? []),
    ...getEquipmentOn(currentEquipment, tile),
  ];
}
