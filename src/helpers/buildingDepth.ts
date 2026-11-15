import type { IPlacedBuilding } from "./defaultBuildings";
import { getSortDepth } from "./drawDepths";
import type { IPixelRect } from "./tallSprites";

const tileSize = 16;

// The game sorts a building at the bottom of its footprint, less its
// SortTileOffset, so the farmhouse sorts 2 rows up, and the things on its
// deck go over it (SV › Building.draw, JunimoHut.draw). It sorts all the
// pieces of a fish pond near the top of its footprint (SV › FishPond.draw).
export function getBuildingDepth({
  building,
  spot,
}: Pick<IPlacedBuilding, "building" | "spot">) {
  const sortY =
    building.fishPond?.sortY ?? building.sortY ?? spot.height * tileSize;

  return getSortDepth(spot.y, sortY);
}

// The game fades a building only while the player is over its footprint
// columns, from the top of its sprite, in whole tiles up from the bottom of
// the footprint, to half a tile into the footprint (SV ›
// Building.UpdateTransparency). So a building does not fade over the side of
// its sprite that is out of its footprint, as the left of the farmhouse.
export function getBuildingFadeArea(
  spot: IFarmSpot,
  spriteHeight: number,
): IPixelRect {
  const spriteRows = Math.floor(spriteHeight / tileSize);

  return {
    height: (spriteRows - spot.height) * tileSize + tileSize / 2,
    width: spot.width * tileSize,
    x: spot.x * tileSize,
    y: (spot.y + spot.height - spriteRows) * tileSize,
  };
}
