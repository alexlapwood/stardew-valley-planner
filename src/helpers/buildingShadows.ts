import { drawSprite } from "./atlas";
import { getDefaultBuildings, type IPlacedBuilding } from "./defaultBuildings";

export type TShadowLayer = "overFloors" | "underFloors";

function getShadowLayer(building: IBuilding): TShadowLayer {
  return building.shadowUnderFloors === true ? "underFloors" : "overFloors";
}

export function drawDefaultBuildingShadows(
  context: CanvasRenderingContext2D,
  buildingsImage: CanvasImageSource,
  map: IFarmMap,
  layer: TShadowLayer,
) {
  drawBuildingShadows(context, buildingsImage, getDefaultBuildings(map), layer);
}

export function drawBuildingShadows(
  context: CanvasRenderingContext2D,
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
        context,
        buildingsImage,
        sprite,
        spot.x * 16 + offset.x,
        spot.y * 16 + offset.y,
      );
    });
  });
}
