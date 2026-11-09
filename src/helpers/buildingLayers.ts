import { drawSprite } from "./atlas";
import type { ISortedDraw } from "./renderSorted";
import type { ITallSprite } from "./tallSprites";

const tileSize = 16;

// tall is the tall sprite of the building.
interface ILayerScene {
  season: string;
  spot: IFarmSpot;
  tall?: ITallSprite;
}

// The game sorts a draw layer 1 pixel of the world past the bottom line of a
// row (SV › Building.draw), so the layer goes after all of that row, also its
// Front tiles, as a bush does. It fades with its building.
export function getBuildingLayerDraws(
  context: CanvasRenderingContext2D,
  buildingsImage: CanvasImageSource,
  layers: readonly IBuildingLayer[],
  { season, spot, tall }: ILayerScene,
): ISortedDraw[] {
  return layers.map(({ offset, seasons, sortY, sprite }) => ({
    draw: () => {
      drawSprite(
        context,
        buildingsImage,
        seasons?.[season] ?? sprite,
        spot.x * tileSize + offset.x,
        spot.y * tileSize + offset.y,
      );
    },
    layer: "afterRow",
    row: spot.y + Math.floor(sortY / tileSize) - 1,
    tall,
  }));
}
