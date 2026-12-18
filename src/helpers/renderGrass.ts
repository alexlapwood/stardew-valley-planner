import { drawSprite, drawSpriteFlipped } from "./atlas";
import { fromLayerDepth, getSortDepth, toGamePixels } from "./drawDepths";
import { forEachFarmItem, isEquipmentHereToday } from "./farm";
import { isOnMap } from "./farmMap";
import { getGrassBlades, type IGrassBlade, type IGrassTile } from "./grassLook";
import { getItemSkin } from "./items";
import { isGrassThing } from "./planThings";
import type { ISortedRun } from "./renderSorted";
import type { ISpriteTarget } from "./sprites";

interface IPlacedBlade {
  blade: IGrassBlade;
  depth: number;
  tile: IGrassTile;
}

const tileSize = 16;

const frontLayerId = "Front";

// The grass of the starters on the ground on the date. A starter on a table
// is an item there.
export function getPlanGrassTiles(
  farmItems: IFarmItems<TFarmItem[]>,
  date: number,
): IGrassTile[] {
  const tiles: IGrassTile[] = [];

  forEachFarmItem<TFarmItem>(farmItems, (farmItem) => {
    if (
      farmItem.type !== "equipment" ||
      !isGrassThing(farmItem) ||
      !isEquipmentHereToday(farmItem, date)
    ) {
      return;
    }

    const grass = getItemSkin(farmItem.equipmentId, farmItem.skin)?.grass;

    if (grass !== undefined) {
      tiles.push({ grass, x: farmItem.x, y: farmItem.y });
    }
  });

  return tiles;
}

// SV › Grass.setUpRandom reads the layer with the id Front.
function getFrontTest(map: IFarmMap) {
  const fronts = map.layers.filter(({ id }) => id === frontLayerId);

  return ({ x, y }: IFarmTile) =>
    isOnMap(map, x, y) &&
    fronts.some(({ gids }) => gids[y * map.width + x] !== 0);
}

// SV › Grass.draw adds the x of the middle of the blade, in pixels of the
// world, ÷ 10^7 to the layer depth of the blade.
function getBladeDepth(tile: IGrassTile, blade: IGrassBlade) {
  const [, , width] = blade.rect;
  const middle = tile.x * tileSize + blade.x + width / 2;

  return (
    getSortDepth(tile.y, blade.sortY) +
    fromLayerDepth(toGamePixels(middle) / 1e7)
  );
}

// The canvas has 1 pixel for each sprite pixel and cannot show the half pixel
// of a blade, so the blade goes on whole pixels.
function drawBlade(
  target: ISpriteTarget,
  grassImage: CanvasImageSource,
  { blade, tile }: IPlacedBlade,
) {
  const draw = blade.flipped ? drawSpriteFlipped : drawSprite;

  draw(
    target,
    grassImage,
    blade.rect,
    Math.round(tile.x * tileSize + blade.x),
    Math.round(tile.y * tileSize + blade.y),
  );
}

// The game sorts each blade by its own depth, so a blade can go over or under
// a thing on its tile. The blades are 1 run of the sort, which keeps the sort
// short on a big lawn.
export function getGrassRun(
  target: ISpriteTarget,
  grassImage: CanvasImageSource,
  tiles: readonly IGrassTile[],
  season: string,
  map: IFarmMap,
): ISortedRun {
  const hasFront = getFrontTest(map);
  const blades = tiles
    .flatMap((tile) =>
      getGrassBlades(tile, season, hasFront(tile)).map(
        (blade): IPlacedBlade => ({
          blade,
          depth: getBladeDepth(tile, blade),
          tile,
        }),
      ),
    )
    .toSorted((a, b) => a.depth - b.depth);

  return {
    depths: blades.map(({ depth }) => depth),
    drawRange: (start, end) => {
      for (let index = start; index < end; index += 1) {
        drawBlade(target, grassImage, blades[index]);
      }
    },
  };
}
