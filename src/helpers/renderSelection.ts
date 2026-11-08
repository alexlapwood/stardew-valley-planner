import type { IBuildingCheck } from "./buildingPlacement";
import type { IDragRegion } from "./dragPlacement";
import type { ICurrentItems } from "./itemPlacement";
import { previewItems } from "./itemPreview";
import type { IEarlyEnd } from "./shownDays";

export interface IHighlightImages {
  amber: HTMLImageElement;
  blockerOutline: HTMLImageElement;
  green: HTMLImageElement;
  grey: HTMLImageElement;
  red: HTMLImageElement;
}

const tileKey = ({ x, y }: IFarmTile) => `${x},${y}`;

export function highlightTiles(
  context: CanvasRenderingContext2D,
  image: HTMLImageElement,
  tiles: readonly { x: number; y: number }[],
) {
  tiles.forEach(({ x, y }) => {
    context.drawImage(image, x * 16, y * 16);
  });
}

// The highlights mix where they overlap, so a tile is green or amber.
function highlightPlaced(
  context: CanvasRenderingContext2D,
  images: IHighlightImages,
  placedTiles: readonly IFarmTile[],
  amberTiles: readonly IFarmTile[],
) {
  const amber = new Map(amberTiles.map((tile) => [tileKey(tile), tile]));

  highlightTiles(
    context,
    images.green,
    placedTiles.filter((tile) => !amber.has(tileKey(tile))),
  );
  highlightTiles(context, images.amber, [...amber.values()]);
}

const getEndTiles = (earlyEnds: readonly IEarlyEnd[]) =>
  earlyEnds.flatMap(({ tiles }) => tiles);

export function renderSelectedRegion(
  context: CanvasRenderingContext2D,
  currentItems: ICurrentItems,
  farmMap: IFarmMap,
  date: number,
  highlightedRegion: IDragRegion,
  images: IHighlightImages,
  selectedItem: ISelectedItem,
) {
  const preview = previewItems({
    currentItems,
    date,
    farmMap,
    region: highlightedRegion,
    selectedItem,
  });

  if (preview !== undefined) {
    highlightPlaced(context, images, preview.placed, [
      ...preview.blocked,
      ...getEndTiles(preview.earlyEnds),
    ]);
    highlightTiles(context, images.red, preview.refused);
    highlightTiles(context, images.blockerOutline, preview.blockerTiles);
  }
}

// A building sprite hides its own footprint, so the tiles of a building go
// over all the sprites, as in the game. earlyEnd is the end of the new
// building when a later thing ends it (⏳).
export function renderBuildingSelection(
  context: CanvasRenderingContext2D,
  images: IHighlightImages,
  buildingCheck: IBuildingCheck | undefined,
  earlyEnd?: IEarlyEnd,
) {
  if (buildingCheck !== undefined) {
    highlightPlaced(
      context,
      images,
      buildingCheck.freeTiles,
      earlyEnd?.tiles ?? [],
    );
    highlightTiles(context, images.red, buildingCheck.blockedTiles);
  }
}
