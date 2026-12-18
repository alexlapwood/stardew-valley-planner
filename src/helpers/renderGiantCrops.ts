import { giantCrops } from "../data/game/giantCrops.json";
import { drawSprite } from "./atlas";
import { getSortDepth } from "./drawDepths";
import type { ISortedDraw } from "./renderSorted";
import type { ISpriteTarget } from "./sprites";

const tileSize = 16;

// The game draws the sprite 1 tile above the footprint and sorts it at the
// bottom of the footprint (SV › GiantCrop.draw). The sprite stands on the
// footprint, so only the tiles above it fade the sprite.
export function getGiantCropDraw(
  target: ISpriteTarget,
  giantCropsImage: CanvasImageSource,
  plantedGiantCrop: IPlantedGiantCrop,
): Pick<ISortedDraw, "depth" | "draw" | "tall"> {
  const { offset, size, sortY, sprite } =
    giantCrops[plantedGiantCrop.giantCropId];
  const [, , width, height] = sprite;
  const x = plantedGiantCrop.x * tileSize + offset.x;
  const y = plantedGiantCrop.y * tileSize + offset.y;

  return {
    depth: getSortDepth(plantedGiantCrop.y, sortY),
    draw: () => {
      drawSprite(target, giantCropsImage, sprite, x, y);
    },
    tall: {
      base: { ...size, x: plantedGiantCrop.x, y: plantedGiantCrop.y },
      drawn: { height, width, x, y },
    },
  };
}
