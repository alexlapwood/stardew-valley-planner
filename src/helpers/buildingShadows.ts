import { drawSprite } from "./atlas";
import { getDefaultBuildings, type IPlacedBuilding } from "./defaultBuildings";
import type { ISpriteTarget } from "./sprites";

export type TShadowLayer = "overFloors" | "underFloors";

function getShadowLayer(building: IBuilding): TShadowLayer {
  return building.shadowUnderFloors === true ? "underFloors" : "overFloors";
}

export function drawDefaultBuildingShadows(
  target: ISpriteTarget,
  buildingsImage: CanvasImageSource,
  map: IFarmMap,
  layer: TShadowLayer,
) {
  drawBuildingShadows(target, buildingsImage, getDefaultBuildings(map), layer);
}

export function drawBuildingShadows(
  target: ISpriteTarget,
  buildingsImage: CanvasImageSource,
  placedBuildings: readonly IPlacedBuilding[],
  layer: TShadowLayer,
) {
  placedBuildings.forEach(({ building, spot }) => {
    if (getShadowLayer(building) !== layer) {
      return;
    }

    building.shadowPieces?.forEach(({ offset, sprite }) => {
      drawSprite(
        target,
        buildingsImage,
        sprite,
        spot.x * 16 + offset.x,
        spot.y * 16 + offset.y,
      );
    });
  });
}
