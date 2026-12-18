import { drawSprite } from "./atlas";
import { getLookSprite, type IPlacedBuilding } from "./defaultBuildings";
import type { ISpriteTarget } from "./sprites";

// The offset of each piece is from the top-left of the footprint.
export function getBackgroundPieces(
  building: IBuilding,
  season: string,
  lookKey?: string,
): ISpritePiece[] {
  const { backgroundLayers = [] } =
    getLookSprite(building, lookKey) ?? building.sprite;

  return backgroundLayers.map(({ offset, seasons, sprite }) => ({
    offset,
    sprite: seasons?.[season] ?? sprite,
  }));
}

// The game draws the background layers of the buildings with the floors,
// under them (SV › GameLocation.drawFloorDecorations, Building.drawBackground).
export function drawBuildingBackgrounds(
  target: ISpriteTarget,
  buildingsImage: CanvasImageSource,
  placedBuildings: readonly IPlacedBuilding[],
  season: string,
) {
  placedBuildings.forEach(({ building, lookKey, spot }) => {
    getBackgroundPieces(building, season, lookKey).forEach(
      ({ offset, sprite }) => {
        drawSprite(
          target,
          buildingsImage,
          sprite,
          spot.x * 16 + offset.x,
          spot.y * 16 + offset.y,
        );
      },
    );
  });
}
