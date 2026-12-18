import { drawSprite } from "./atlas";
import { getSortDepth } from "./drawDepths";
import type { ISortedDraw } from "./renderSorted";
import type { ISpriteTarget } from "./sprites";
import type { ITallSprite } from "./tallSprites";

const tileSize = 16;

// tall is the tall sprite of the building.
interface ILayerScene {
  season: string;
  spot: IFarmSpot;
  tall?: ITallSprite;
}

// The game sorts a draw layer 1 pixel of the world past the bottom line of a
// row (SV › Building.draw), so the layer goes over the Front tiles of that
// row, as a bush does. It fades with its building.
export function getBuildingLayerDraws(
  target: ISpriteTarget,
  buildingsImage: CanvasImageSource,
  layers: readonly IBuildingLayer[],
  { season, spot, tall }: ILayerScene,
): ISortedDraw[] {
  return layers.map(({ offset, seasons, sortY, sprite }) => ({
    depth: getSortDepth(spot.y, sortY),
    draw: () => {
      drawSprite(
        target,
        buildingsImage,
        seasons?.[season] ?? sprite,
        spot.x * tileSize + offset.x,
        spot.y * tileSize + offset.y,
      );
    },
    layer: "building",
    tall,
  }));
}
