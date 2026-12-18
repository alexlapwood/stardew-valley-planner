import { crops } from "../data/game/crops.json";
import { drawSpriteOnTile } from "./atlas";
import { getCropSprites } from "./crop";
import { getSeasonName } from "./date";
import type { ISpriteTarget } from "./sprites";

export function renderCropToContext(
  target: ISpriteTarget,
  cropsImage: CanvasImageSource,
  plantedCrop: IPlantedCrop,
  date: number,
) {
  const { cropId, datePlanted, x, y } = plantedCrop;

  getCropSprites(
    crops[cropId],
    date - datePlanted,
    x,
    y,
    getSeasonName(date),
  ).forEach((rect) => {
    drawSpriteOnTile(target, cropsImage, rect, x, y);
  });
}
