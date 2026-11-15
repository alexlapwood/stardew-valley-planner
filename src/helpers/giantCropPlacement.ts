import { createPatternGap } from "./dragGap";
import {
  getDragTiles,
  type IDragRegion,
  placeAlongDrag,
} from "./dragPlacement";
import { getGiantCropSize } from "./giantCrops";
import { fitGiantCrop, type ICurrentItems } from "./itemPlacement";
import { getThingTiles } from "./planThings";
import { getShownPlan } from "./shownDays";

// The cursor tile is the top-left tile of the footprint, where the game keeps
// a giant crop (SV › GiantCrop).
export function giantCropsForRegion(
  giantCropId: string,
  region: IDragRegion,
  date: number,
) {
  return getDragTiles(region).map(({ x, y }): IPlantedGiantCrop => ({
    datePlanted: date,
    giantCropId,
    type: "giantCrop",
    x,
    y,
  }));
}

const tileKey = ({ x, y }: IFarmTile) => `${x},${y}`;

// A giant crop goes down only when each tile of its footprint takes it. A
// drag keeps the footprints apart, as it does for a piece of furniture
// (itemGap). freeTiles and blockedTiles are the tiles of the footprints that
// take the giant crops and that do not, and gapTiles the other tiles where
// the gap puts no giant crop.
export function checkGiantCropsToPlant(
  giantCropsToPlant: readonly IPlantedGiantCrop[],
  plan: ICurrentItems,
  farmMap: IFarmMap,
) {
  const currentItems = getShownPlan({ ...plan, farmMap });
  const freeTiles = new Map<string, IFarmTile>();
  const blockedTiles = new Map<string, IFarmTile>();
  const [first] = giantCropsToPlant;
  const size =
    first === undefined ? undefined : getGiantCropSize(first.giantCropId);
  const { placed, refused, skipped } = placeAlongDrag(giantCropsToPlant, {
    canPlace: (giantCropToPlant, placedInDrag) => {
      const tiles = fitGiantCrop(
        giantCropToPlant,
        plan,
        currentItems,
        farmMap,
      ).map(({ fits, tile }) => ({
        fits: fits && placedInDrag.at(tile.x, tile.y) === undefined,
        tile,
      }));

      tiles.forEach(({ fits, tile }) => {
        (fits ? freeTiles : blockedTiles).set(tileKey(tile), tile);
      });

      return tiles.every(({ fits }) => fits);
    },
    gap:
      size === undefined
        ? undefined
        : createPatternGap({ across: size.width, down: size.height, shift: 0 }),
    tilesOf: getThingTiles,
  });
  const isMarked = (tile: IFarmTile) =>
    freeTiles.has(tileKey(tile)) || blockedTiles.has(tileKey(tile));

  return {
    blockedTiles: [...blockedTiles.values()],
    freeTiles: [...freeTiles.values()],
    gapTiles: skipped
      .map(({ x, y }) => ({ x, y }))
      .filter((tile) => !isMarked(tile)),
    placed,
    refused,
  };
}
