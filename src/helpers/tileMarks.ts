import type { ISortedDraw, TSortedLayer, TSortedPlace } from "./renderSorted";
import type { TIsPreviewTile } from "./tallSprites";

export interface IHighlightImages {
  amber: HTMLImageElement;
  green: HTMLImageElement;
  grey: HTMLImageElement;
  red: HTMLImageElement;
}

export interface ISortDepth {
  layer: TSortedLayer;
  row: number;
}

// "floor" is the depth of a floor, which draws on the ground, under all the
// sprites.
export type TTileDepth = ISortDepth | "floor";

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

// The ground draws the marks of the floors: the marks under a floor go
// before the floors, and the others after all of the ground. drawOverAll
// draws the top marks, after all the map.
export interface IMarkDraws {
  drawOverAll: () => void;
  drawOverGround: () => void;
  drawUnderFloors: () => void;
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

export function highlightTiles(
  context: CanvasRenderingContext2D,
  image: HTMLImageElement,
  tiles: readonly { x: number; y: number }[],
) {
  tiles.forEach(({ x, y }) => {
    context.drawImage(image, x * 16, y * 16);
  });
}

function drawMarks(
  context: CanvasRenderingContext2D,
  images: IHighlightImages,
  marks: readonly TTileMark[],
) {
  marks.forEach(({ colour, tile }) => {
    highlightTiles(context, images[colour], [tile]);
  });
}

function groupBySortDepth(marks: readonly IDepthMark[]) {
  const groups = new Map<string, IMarkGroup>();

  marks.forEach(({ colour, depth, place, tile }) => {
    if (depth === "floor") {
      return;
    }

    const key = `${depth.row},${depth.layer},${place},${colour}`;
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
  context: CanvasRenderingContext2D,
  images: IHighlightImages,
  marks: readonly TTileMark[],
): IMarkDraws {
  const depthMarks = marks.filter(isDepthMark);
  const floorMarks = depthMarks.filter(({ depth }) => depth === "floor");

  return {
    drawOverAll: () => {
      drawMarks(context, images, marks.filter(isTopMark));
    },
    drawOverGround: () => {
      drawMarks(
        context,
        images,
        floorMarks.filter(({ place }) => place === "over"),
      );
    },
    drawUnderFloors: () => {
      drawMarks(
        context,
        images,
        floorMarks.filter(({ place }) => place === "under"),
      );
    },
    sorted: groupBySortDepth(depthMarks).map(
      ({ colour, depth, place, tiles }): ISortedDraw => ({
        draw: () => {
          highlightTiles(context, images[colour], tiles);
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
