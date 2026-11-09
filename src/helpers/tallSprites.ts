import type { IDragRegion } from "./dragPlacement";
import type { ISortedDraw } from "./renderSorted";

export interface IPixelRect {
  height: number;
  width: number;
  x: number;
  y: number;
}

// A tall sprite stands on its base tiles and draws over the tiles above and
// beside them. The base tiles never fade the sprite. The base of a building is
// its footprint. The base of a tree is its whole trunk row, because the game
// fades a tree only for the leaves above its trunk.
export interface ITallSprite {
  base: IFarmSpot;
  drawn: IPixelRect;
}

// Inclusive tile bounds, with x1 <= x2 and y1 <= y2.
interface ITileArea {
  x1: number;
  x2: number;
  y1: number;
  y2: number;
}

const tileSize = 16;

export const fadedAlpha = 0.4;

function getBaseArea({ height, width, x, y }: IFarmSpot): ITileArea {
  return { x1: x, x2: x + width - 1, y1: y, y2: y + height - 1 };
}

// A tile is under the sprite when the sprite covers the middle of the tile.
// The edge of a sprite can go a few pixels into a tile, such as the farmhouse
// into the tile in front of its door, and that tile does not count.
function firstTile(start: number) {
  return Math.ceil((start - tileSize / 2) / tileSize);
}

function lastTile(end: number) {
  return Math.ceil((end - tileSize / 2) / tileSize) - 1;
}

function getDrawnArea({ height, width, x, y }: IPixelRect): ITileArea {
  return {
    x1: firstTile(x),
    x2: lastTile(x + width),
    y1: firstTile(y),
    y2: lastTile(y + height),
  };
}

export function getTreeTallSprite(
  trunkRow: number,
  drawn: IPixelRect,
): ITallSprite {
  const { x1, x2 } = getDrawnArea(drawn);

  return { base: { height: 1, width: x2 - x1 + 1, x: x1, y: trunkRow }, drawn };
}

function getRegionArea({ x1, x2, y1, y2 }: IDragRegion): ITileArea {
  return {
    x1: Math.min(x1, x2),
    x2: Math.max(x1, x2),
    y1: Math.min(y1, y2),
    y2: Math.max(y1, y2),
  };
}

const isInArea = ({ x1, x2, y1, y2 }: ITileArea, x: number, y: number) =>
  x >= x1 && x <= x2 && y >= y1 && y <= y2;

// The tiles of a preview are not always a rectangle, as the tiles of a
// furniture box or a building footprint out of the drag, so the preview
// gives a test for each tile: the marks of the preview, or the tiles of the
// cursor when there are no marks.
export type TIsPreviewTile = (x: number, y: number) => boolean;

export function inRegion(region: IDragRegion): TIsPreviewTile {
  const area = getRegionArea(region);

  return (x, y) => isInArea(area, x, y);
}

function someTileIn(area: ITileArea, test: TIsPreviewTile) {
  for (let y = area.y1; y <= area.y2; y += 1) {
    for (let x = area.x1; x <= area.x2; x += 1) {
      if (test(x, y)) {
        return true;
      }
    }
  }

  return false;
}

// The sprite fades when a tile of the preview is under the sprite and is not
// a base tile. The test goes over the few tiles that the sprite covers, and
// not over the tiles of the preview, which can be the whole farm.
export function isTallSpriteFadedBy(
  { base, drawn }: ITallSprite,
  isPreviewTile: TIsPreviewTile,
) {
  const baseArea = getBaseArea(base);

  return someTileIn(
    getDrawnArea(drawn),
    (x, y) => !isInArea(baseArea, x, y) && isPreviewTile(x, y),
  );
}

export function isTallSpriteFaded(
  tall: ITallSprite,
  region: IDragRegion | undefined,
) {
  return region !== undefined && isTallSpriteFadedBy(tall, inRegion(region));
}

function drawFaded(context: CanvasRenderingContext2D, draw: () => void) {
  const { globalAlpha } = context;

  context.globalAlpha = globalAlpha * fadedAlpha;
  draw();
  context.globalAlpha = globalAlpha;
}

// A sprite fades when it covers a tile of the preview, so the tile under it
// shows.
export function fadeTallSprites(
  context: CanvasRenderingContext2D,
  draws: readonly ISortedDraw[],
  isPreviewTile: TIsPreviewTile | undefined,
): readonly ISortedDraw[] {
  if (isPreviewTile === undefined) {
    return draws;
  }

  return draws.map((sortedDraw) => {
    const { draw, fadedDraw, tall } = sortedDraw;

    return tall !== undefined && isTallSpriteFadedBy(tall, isPreviewTile)
      ? {
          ...sortedDraw,
          draw:
            fadedDraw ??
            (() => {
              drawFaded(context, draw);
            }),
        }
      : sortedDraw;
  });
}
