import { getCrabPotOffset } from "./farmWater";
import { getBottomRow, isFurnitureItem } from "./furniture";
import { getHeldTorch } from "./heldTorch";
import type { THolder } from "./holderFinds";
import { getHolderKind, type THolderKind } from "./holders";
import { getItem, getItemSkin } from "./items";
import type { TSortedPlace } from "./renderSorted";

const tileSize = 16;

const gamePixelsInAPixel = 4;

// The game sorts the sprites of the world by their layer depth: the pixel of
// the world that a sprite sorts at, ÷ 10000, at 4 pixels of the world to a
// pixel of a sprite. A depth is that pixel in pixels of a sprite, down from
// the top of the map. Thus the sortY of the data, which is down from the top
// of a footprint, gives a depth too.
export const fromGamePixels = (gamePixels: number) =>
  gamePixels / gamePixelsInAPixel;

export const toGamePixels = (pixels: number) => pixels * gamePixelsInAPixel;

const pixelsInALayerDepth = 10000 / gamePixelsInAPixel;

export const fromLayerDepth = (layerDepth: number) =>
  layerDepth * pixelsInALayerDepth;

export const getRowTop = (row: number) => row * tileSize;

export const getRowBottom = (row: number) => (row + 1) * tileSize;

export const getSortDepth = (top: number, sortY: number) =>
  getRowTop(top) + sortY;

// SV › Tree.draw, FruitTree.draw and Bush.draw take x ÷ 10^6 off the layer
// depth, so of 2 trees in a row, the left one goes over the right one.
export const getTreeStep = ({ x }: IFarmTile) => fromLayerDepth(-x / 1e6);

// SV › Bush.draw sorts a bush 48 pixels of the world under the middle of its
// box, which is 1 row high.
const bushSortY = tileSize / 2 + fromGamePixels(48);

export const getBushDepth = (tile: IFarmTile) =>
  getSortDepth(tile.y, bushSortY) + getTreeStep(tile);

// SV › Object.draw sorts an object at the middle of its tile, and so do
// Fence.draw and Crop.draw.
export const getMiddleDepth = ({ y }: IFarmTile) =>
  getSortDepth(y, tileSize / 2);

// SV › Object.draw adds x ÷ 10^5 to the depth of a big craftable.
export const getBigCraftableDepth = ({ x, y }: IFarmTile) =>
  getRowBottom(y) - fromGamePixels(24) + fromLayerDepth(x / 1e5);

const getTorchDepth = (tile: IFarmTile) =>
  getMiddleDepth(tile) - fromGamePixels(16);

// SV › Objects.CrabPot.draw sorts a pot at the top line of its row, plus its
// move away from the shore (getCrabPotOffset) and x % 4 pixels of the world.
// It sorts the strip of water over the pot at that pixel ÷ 9999: on a map of
// less than 156 rows, less than 1 pixel of the world over the pot, with no
// sprite that touches the pot between them, so the strip draws with the pot.
// With no farm water, the pot is still on its tile.
const getCrabPotDepth = (pot: IFarmTile, water?: IFarmWater) =>
  getRowTop(pot.y) +
  (water === undefined ? 0 : getCrabPotOffset(water, pot)[1]) +
  fromGamePixels(pot.x % 4);

// SV › Game1.DrawWorld draws a tile of Game1.crabPotOverlayTiles 1 pixel of
// the world up from the top line of its row.
export const getCrabPotOverlayDepth = (row: number) =>
  getRowTop(row) - fromGamePixels(1);

const getPedestalDepth = ({ y }: IFarmTile) => getRowTop(y) - fromGamePixels(2);

const getFurnitureDepth = (piece: IInstalledEquipment) =>
  getRowBottom(getBottomRow(piece)) - fromGamePixels(8);

// A thing on the ground (SV › Object.draw, Furniture.draw, Torch.draw,
// CrabPot.draw, ItemPedestal.draw, Fence.draw). water is the farm water that a
// crab pot floats in.
export function getEquipmentDepth(
  installed: IInstalledEquipment,
  water?: IFarmWater,
) {
  const { equipmentId, skin } = installed;
  const kind = getItem(equipmentId)?.kind;
  const itemSkin = getItemSkin(equipmentId, skin);

  if (kind === "furniture") {
    return getFurnitureDepth(installed);
  }

  if (kind === "bigCraftable") {
    return itemSkin?.pedestal === undefined
      ? getBigCraftableDepth(installed)
      : getPedestalDepth(installed);
  }

  if (itemSkin?.torch !== undefined) {
    return getTorchDepth(installed);
  }

  return itemSkin?.crabPot === true
    ? getCrabPotDepth(installed, water)
    : getMiddleDepth(installed);
}

type THeldDepth = (
  held: IInstalledEquipment,
  holder: THolder,
  torchPlace: TSortedPlace,
) => number;

// SV › Object.draw sorts the part of a sprinkler just past the bottom line of
// its tile, and its torch under the part when the part moves the torch.
const getSprinklerHeldDepth: THeldDepth = (held, sprinkler, torchPlace) => {
  const bottom = getRowBottom(sprinkler.y);

  if (getHeldTorch(held) === undefined) {
    return bottom + fromLayerDepth(1e-5);
  }

  return torchPlace === "under"
    ? bottom + fromLayerDepth(1e-6)
    : bottom + fromGamePixels(2);
};

// SV › Furniture.draw, Object.draw, Sign.draw, Mannequin.draw,
// ItemPedestal.draw and Fence.draw. A tapper sorts over the top of its tree
// (Tree.draw). On a table, a piece of furniture sorts just over the table, and
// an object just past the bottom line of the box, over all of that row.
const heldDepths: Record<THolderKind, THeldDepth> = {
  fence: (_, fence) => getRowBottom(fence.y),
  mannequin: (_, mannequin) =>
    getBigCraftableDepth(mannequin) + fromLayerDepth(1e-4),
  pedestal: (_, pedestal) => getRowTop(pedestal.y),
  scarecrow: (_, scarecrow) =>
    getBigCraftableDepth(scarecrow) + fromGamePixels(4),
  sign: (_, sign) => getBigCraftableDepth(sign) + fromLayerDepth(2e-5),
  sprinkler: getSprinklerHeldDepth,
  table: (held, table) =>
    getRowBottom(getBottomRow(table)) +
    fromGamePixels(isFurnitureItem(held.equipmentId) ? -7 : 1),
  tree: (_, tree) =>
    getRowBottom(tree.y) + fromGamePixels(2) + fromLayerDepth(tree.x / 1e6),
};

// torchPlace is the place of a torch on a sprinkler, under or over its part
// (getSprinklerPlace). With no place, as for a tile mark, the torch takes the
// lower depth, under all that the sprinkler holds.
export function getHeldDepth(
  held: IInstalledEquipment,
  holder: THolder,
  torchPlace: TSortedPlace = "under",
) {
  const kind =
    holder.type === "tree" ? "tree" : (getHolderKind(holder) ?? "table");

  return heldDepths[kind](held, holder, torchPlace);
}
