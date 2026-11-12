import type { IDragRegion } from "./dragPlacement";
import { forEachTileInRegion, getFenceMap } from "./farm";
import { findHolderOf } from "./holderFinds";
import type { ICurrentItems } from "./itemPlacement";
import { getFootprintTiles } from "./plannedBuildings";
import {
  getThingTiles,
  isFloorThing,
  isHeldThing,
  isRugThing,
} from "./planThings";
import { planRegionErase } from "./regionErase";
import type { IItemMotion } from "./renderEquipment";
import {
  getItemDraws,
  type IItemImages,
  type TGetTreeSchedule,
} from "./renderItems";
import type { ISortedDraw } from "./renderSorted";
import { getShownPlan } from "./shownDays";
import { getRedTint } from "./silhouette";
import type { THighlight, TTileMark } from "./tileMarks";

// wholeTiles are the tiles of the buildings and the bushes that go as a
// whole, also out of the region, and backTiles are the tiles of the bushes
// that come back. goneTiles and emptyTiles are only the other tiles, with and
// without a thing that goes, so that no tile gets 2 highlights. goneTiles have
// the whole box of a piece of furniture that goes, also out of the region,
// and of the holder of a held thing that goes, which stays.
// goneItems are the crops, the trees and the items that go, but not the
// floors and the rugs, which draw on the ground and only get the red tiles.
export interface IErasePreview {
  backTiles: IFarmTile[];
  emptyTiles: IFarmTile[];
  goneItems: TFarmItem[];
  goneTiles: IFarmTile[];
  wholeTiles: IFarmTile[];
}

// plannedItems are all the items of the plan as they show, because a fence
// that goes joins to the fences beside it. The motion is the motion of the
// map, so the red flame of a torch that goes is the frame of its flame, and a
// red crab pot that goes bobs with the crab pot.
export interface IGoneItemsScene extends IItemMotion {
  date: number;
  getTreeSchedule: TGetTreeSchedule;
  plannedItems: IFarmItems<TFarmItem[]>;
}

type TItemAtlases = Record<keyof IItemImages, HTMLImageElement>;

const tileKey = ({ x, y }: IFarmTile) => `${x},${y}`;

const isOnGround = (farmItem: TFarmItem) =>
  isFloorThing(farmItem) || isRugThing(farmItem);

// The preview plans the whole erase, because whether a bush comes back
// depends on the things that the same erase takes off its tiles.
export function previewErase(
  currentItems: ICurrentItems,
  farmMap: IFarmMap,
  date: number,
  region: IDragRegion | undefined,
  selectedItem: ISelectedItem | undefined,
): IErasePreview | undefined {
  if (
    region === undefined ||
    selectedItem?.type !== "tool" ||
    selectedItem.id !== "pick-axe"
  ) {
    return undefined;
  }

  const { bushes, erasedBuildings, erasedItems, fixed } = planRegionErase(
    currentItems,
    farmMap,
    region,
    date,
  );
  const wholeTiles = [
    ...erasedBuildings.flatMap(getFootprintTiles),
    ...fixed.tiles,
    ...bushes.cutTiles,
  ];
  const coveredTiles = new Set(
    [...wholeTiles, ...bushes.backTiles].map(tileKey),
  );
  const shownEquipment = getShownPlan(currentItems, farmMap).currentEquipment;
  const getEraseTiles = (farmItem: TFarmItem) => {
    const holder = isHeldThing(farmItem)
      ? findHolderOf(shownEquipment, farmItem, date)
      : undefined;

    return getThingTiles(holder ?? farmItem);
  };
  const goneTiles = new Map(
    erasedItems
      .flatMap(getEraseTiles)
      .filter((tile) => !coveredTiles.has(tileKey(tile)))
      .map((tile) => [tileKey(tile), tile]),
  );
  const preview: IErasePreview = {
    backTiles: bushes.backTiles,
    emptyTiles: [],
    goneItems: erasedItems.filter((farmItem) => !isOnGround(farmItem)),
    goneTiles: [...goneTiles.values()],
    wholeTiles,
  };

  forEachTileInRegion(region, (x, y) => {
    const key = tileKey({ x, y });

    if (!coveredTiles.has(key) && !goneTiles.has(key)) {
      preview.emptyTiles.push({ x, y });
    }
  });

  return preview;
}

function getRedImages(images: TItemAtlases): IItemImages | undefined {
  const crops = getRedTint(images.crops);
  const fences = getRedTint(images.fences);
  const items = getRedTint(images.items);
  const trees = getRedTint(images.trees);

  return crops === undefined ||
    fences === undefined ||
    items === undefined ||
    trees === undefined
    ? undefined
    : { crops, fences, items, trees };
}

// A thing that goes is red at its own depth, over its own sprite, so that an
// item that goes does not look like the floor under it. It fades with the
// sprite of the thing.
export function getGoneItemDraws(
  context: CanvasRenderingContext2D,
  { goneItems }: IErasePreview,
  images: TItemAtlases,
  { date, getTreeSchedule, plannedItems, ...motion }: IGoneItemsScene,
): ISortedDraw[] {
  const redImages = goneItems.length === 0 ? undefined : getRedImages(images);

  if (redImages === undefined) {
    return [];
  }

  const goneByTile: IFarmItems<TFarmItem[]> = {};

  goneItems.forEach((farmItem) => {
    const row = goneByTile[farmItem.y];

    if (row === undefined) {
      goneByTile[farmItem.y] = { [farmItem.x]: [farmItem] };
    } else {
      row[farmItem.x] = [farmItem];
    }
  });

  return getItemDraws(
    context,
    redImages,
    goneByTile,
    date,
    getTreeSchedule,
    getFenceMap(plannedItems, date),
    motion,
    plannedItems,
  ).map((draw): ISortedDraw => ({ ...draw, place: "over" }));
}

const topMark =
  (colour: THighlight) =>
  (tile: IFarmTile): TTileMark => ({ colour, depth: "top", tile });

// All the tiles of an erase go over all the map, as the red tiles of a
// placement do. A bush that comes back can be in the box of a building that
// goes, so the red tiles go last, over the green tiles.
export function getEraseMarks(preview: IErasePreview): TTileMark[] {
  return [
    ...preview.emptyTiles.map(topMark("grey")),
    ...preview.backTiles.map(topMark("green")),
    ...[...preview.goneTiles, ...preview.wholeTiles].map(topMark("red")),
  ];
}
