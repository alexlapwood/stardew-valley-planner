import type { IDragRegion } from "./dragPlacement";
import { forEachTileInRegion, getFenceMap } from "./farm";
import type { ICurrentItems } from "./itemPlacement";
import { getFootprintTiles } from "./plannedBuildings";
import { isFloorThing } from "./planThings";
import { planRegionErase } from "./regionErase";
import {
  getItemDraws,
  type IItemImages,
  type TGetTreeSchedule,
} from "./renderItems";
import { highlightTiles, type IHighlightImages } from "./renderSelection";
import { renderSortedDraws } from "./renderSorted";
import { getRedTint } from "./silhouette";
import { fadeTallSprites } from "./tallSprites";

// wholeTiles are the tiles of the buildings and the bushes that go as a
// whole, also out of the region, and backTiles are the tiles of the bushes
// that come back. Both go over the sprites, so goneTiles and emptyTiles, which
// go under the sprites, are only the other tiles of the region, with and
// without a thing that goes. goneItems are the crops, the trees and the items
// that go, but not the floors.
export interface IErasePreview {
  backTiles: IFarmTile[];
  emptyTiles: IFarmTile[];
  goneItems: TFarmItem[];
  goneTiles: IFarmTile[];
  region: IDragRegion;
  wholeTiles: IFarmTile[];
}

// plannedItems are all the items of the plan as they show, because a fence
// that goes joins to the fences beside it.
export interface IGoneItemsScene {
  date: number;
  getTreeSchedule: TGetTreeSchedule;
  plannedItems: IFarmItems<TFarmItem[]>;
}

type TItemAtlases = Record<keyof IItemImages, HTMLImageElement>;

const tileKey = ({ x, y }: IFarmTile) => `${x},${y}`;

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
  const itemTiles = new Set(erasedItems.map(tileKey));
  const preview: IErasePreview = {
    backTiles: bushes.backTiles,
    emptyTiles: [],
    goneItems: erasedItems.filter((farmItem) => !isFloorThing(farmItem)),
    goneTiles: [],
    region,
    wholeTiles,
  };

  forEachTileInRegion(region, (x, y) => {
    const tile = { x, y };
    const key = tileKey(tile);

    if (!coveredTiles.has(key)) {
      (itemTiles.has(key) ? preview.goneTiles : preview.emptyTiles).push(tile);
    }
  });

  return preview;
}

export function renderEraseUnder(
  context: CanvasRenderingContext2D,
  { emptyTiles, goneTiles }: IErasePreview,
  images: IHighlightImages,
) {
  highlightTiles(context, images.red, goneTiles);
  highlightTiles(context, images.grey, emptyTiles);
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

// A thing that goes is red over all the sprites, so that it shows also where
// a building covers it, and so that an item that goes does not look like the
// floor under it.
function renderGoneItems(
  context: CanvasRenderingContext2D,
  { goneItems, region }: IErasePreview,
  images: TItemAtlases,
  { date, getTreeSchedule, plannedItems }: IGoneItemsScene,
) {
  const redImages = goneItems.length === 0 ? undefined : getRedImages(images);

  if (redImages === undefined) {
    return;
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
  renderSortedDraws(
    fadeTallSprites(
      context,
      getItemDraws(
        context,
        redImages,
        goneByTile,
        date,
        getTreeSchedule,
        getFenceMap(plannedItems, date),
      ),
      region,
    ),
  );
}

export function renderEraseOver(
  context: CanvasRenderingContext2D,
  preview: IErasePreview,
  images: TItemAtlases & { highlight: IHighlightImages },
  scene: IGoneItemsScene,
) {
  highlightTiles(context, images.highlight.red, preview.wholeTiles);
  highlightTiles(context, images.highlight.green, preview.backTiles);
  renderGoneItems(context, preview, images, scene);
}
