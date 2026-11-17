import { buildings } from "../../../data/game/buildings.json";
import { getBackgroundPieces } from "../../../helpers/buildingBackgrounds";
import { seasonNames } from "../../../helpers/date";
import { getBuildingSprite } from "../../../helpers/defaultBuildings";
import { type IIconLook, toIconLook } from "../../../helpers/iconFit";

// As in the game menu, the icon has the background layers under the sprite
// (SV › Building.drawInMenu).
export function getBuildingLook(
  buildingId: string,
  season: string,
  lookKey?: string,
): IIconLook {
  const building = buildings[buildingId];
  const { offset, rect } = getBuildingSprite(building, season, lookKey);

  return toIconLook(
    "buildings",
    rect,
    getBackgroundPieces(building, season, lookKey).map((piece) => ({
      atlas: "buildings",
      dx: piece.offset.x - offset.x,
      dy: piece.offset.y - offset.y,
      rect: piece.sprite,
    })),
  );
}

export function getBuildingLooks(
  buildingId: string,
  lookKeys: readonly (string | undefined)[],
): IIconLook[] {
  return lookKeys.flatMap((lookKey) =>
    seasonNames.map((season) => getBuildingLook(buildingId, season, lookKey)),
  );
}
