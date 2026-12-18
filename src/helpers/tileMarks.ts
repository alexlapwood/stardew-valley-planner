import { drawSprite } from "./atlas";
import { fromLayerDepth, getRowTop } from "./drawDepths";
import type { ISortedDraw, TSortedLayer, TSortedPlace } from "./renderSorted";
import type { ISpriteTarget } from "./sprites";
import type { TIsPreviewTile } from "./tallSprites";

export interface IHighlightImages {
  amber: HTMLImageElement;
  green: HTMLImageElement;
  grey: HTMLImageElement;
  red: HTMLImageElement;
}

export interface ISortDepth {
  depth: number;
  layer: TSortedLayer;
}

// A mark in a row goes just past the top line of the row: over the things of
// the row above that sort on that line, as its Front tiles and a building
// there, and under the things of its own row, as the blades of grass on its
// tile. The step is less than any step of the game.
export const getRowMarkDepth = (row: number): ISortDepth => ({
  depth: getRowTop(row) + fromLayerDepth(1e-8),
  layer: "item",
});

// "floor" and "rug" are the depths of a floor and of a rug, which draw on the
// ground, under all the sprites, and a rug over the floors.
type TGroundDepth = "floor" | "rug";

export type TTileDepth = ISortDepth | TGroundDepth;

export type THighlight = "amber" | "green" | "grey" | "red";

// A mark is the highlight of a tile of a preview. A depth mark draws at the
// depth of the thing on the tile when the click is done, under or over that
// thing. A top mark draws over all the map, also its Front and AlwaysFront
// tiles.
export interface IDepthMark {
  colour: THighlight;
  depth: TTileDepth;
  place: TSortedPlace;
  tile: IFarmTile;
}

export interface ITopMark {
  colour: THighlight;
  depth: "top";
  tile: IFarmTile;
}

export type TTileMark = IDepthMark | ITopMark;

// The ground draws the marks of the floors and the rugs: the marks under a
// floor go before the floors, the marks under a rug before the rugs, and the
// others after all of the ground. drawOverAll draws the top marks, after all
// the map.
export interface IMarkDraws {
  drawOverAll: () => void;
  drawOverGround: () => void;
  drawUnderFloors: () => void;
  drawUnderRugs: () => void;
  sorted: ISortedDraw[];
}

interface IMarkGroup {
  colour: THighlight;
  depth: ISortDepth;
  place: TSortedPlace;
  tiles: IFarmTile[];
}

const tileKey = ({ x, y }: IFarmTile) => `${x},${y}`;

const isTopMark = (mark: TTileMark): mark is ITopMark => mark.depth === "top";

const isDepthMark = (mark: TTileMark): mark is IDepthMark => !isTopMark(mark);

const isGroundDepth = (depth: TTileDepth): depth is TGroundDepth =>
  typeof depth === "string";

export function highlightTiles(
  target: ISpriteTarget,
  image: HTMLImageElement,
  tiles: readonly { x: number; y: number }[],
) {
  tiles.forEach(({ x, y }) => {
    drawSprite(target, image, [0, 0, 16, 16], x * 16, y * 16);
  });
}

function drawMarks(
  target: ISpriteTarget,
  images: IHighlightImages,
  marks: readonly TTileMark[],
) {
  marks.forEach(({ colour, tile }) => {
    highlightTiles(target, images[colour], [tile]);
  });
}

function groupBySortDepth(marks: readonly IDepthMark[]) {
  const groups = new Map<string, IMarkGroup>();

  marks.forEach(({ colour, depth, place, tile }) => {
    if (isGroundDepth(depth)) {
      return;
    }

    const key = `${depth.depth},${depth.layer},${place},${colour}`;
    const group = groups.get(key);

    if (group === undefined) {
      groups.set(key, { colour, depth, place, tiles: [tile] });
    } else {
      group.tiles.push(tile);
    }
  });

  return [...groups.values()];
}

// 1 draw for each depth keeps the sort short on a big drag.
export function getMarkDraws(
  target: ISpriteTarget,
  images: IHighlightImages,
  marks: readonly TTileMark[],
): IMarkDraws {
  const depthMarks = marks.filter(isDepthMark);
  const drawGroundMarks =
    (depths: readonly TTileDepth[], at: TSortedPlace) => () => {
      drawMarks(
        target,
        images,
        depthMarks.filter(
          ({ depth, place }) => depths.includes(depth) && place === at,
        ),
      );
    };

  return {
    drawOverAll: () => {
      drawMarks(target, images, marks.filter(isTopMark));
    },
    drawOverGround: drawGroundMarks(["floor", "rug"], "over"),
    drawUnderFloors: drawGroundMarks(["floor"], "under"),
    drawUnderRugs: drawGroundMarks(["rug"], "under"),
    sorted: groupBySortDepth(depthMarks).map(
      ({ colour, depth, place, tiles }): ISortedDraw => ({
        draw: () => {
          highlightTiles(target, images[colour], tiles);
        },
        ...depth,
        place,
      }),
    ),
  };
}

// A sprite fades when it covers a marked tile, so the tile under it shows.
// With no marks, the sprites over the tiles of the cursor fade.
export function getFadeTiles(
  marks: readonly TTileMark[],
  fallback: TIsPreviewTile | undefined,
): TIsPreviewTile | undefined {
  if (marks.length === 0) {
    return fallback;
  }

  const marked = new Set(marks.map(({ tile }) => tileKey(tile)));

  return (x, y) => marked.has(tileKey({ x, y }));
}
