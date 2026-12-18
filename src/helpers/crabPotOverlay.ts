import { isBobbingPot } from "./crabPotClock";
import { getCrabPotOverlayDepth } from "./drawDepths";
import { forEachFarmItem, isEquipmentHereToday } from "./farm";
import { flagsAt, isOnMap } from "./farmMap";
import { getCrabPotOffset } from "./farmWater";
import { getNextFrameChange, type TNextChange } from "./mapFrames";
import { drawTileAt } from "./renderFarmMap";
import type { ISortedDraw } from "./renderSorted";
import type { ISpriteTarget } from "./sprites";

// The game draws again only the tiles of the layer with this id, not of the
// other layers of the Buildings group (SV › Game1.DrawWorld).
const overlayLayerId = "Buildings";

// gid is the tile of the Buildings layer at x, y.
export interface ICrabPotOverlayTile extends IFarmTile {
  gid: number;
}

// The bob takes the bottom of a pot into the row below it, and its move away
// from the shore takes it into the column beside it. A pot that moves up from
// the land below it goes under the bank on its own tile.
function getCoveredTiles({ x, y }: IFarmTile, [dx, dy]: TPixelOffset) {
  return [
    ...(dy < 0 ? [{ x, y }] : []),
    { x, y: y + 1 },
    ...(dx < 0 ? [{ x: x - 1, y: y + 1 }] : []),
    ...(dx > 0 ? [{ x: x + 1, y: y + 1 }] : []),
  ];
}

const isWaterAt = (map: IFarmMap, { x, y }: IFarmTile) =>
  (flagsAt(map, x, y) & map.ruleFlags.water) !== 0;

// SV › Objects.CrabPot.getOverlayTiles, addOverlayTilesIfNecessary: a covered
// tile is drawn again where it has a Buildings tile with no water below it,
// the bank in front of the pot. Game1.crabPotOverlayTiles holds each tile 1
// time, also for 2 pots.
export function getCrabPotOverlayTiles(
  map: IFarmMap,
  pots: readonly IFarmTile[],
): ICrabPotOverlayTile[] {
  const layer = map.layers.find(({ id }) => id === overlayLayerId);
  const tiles = new Map<string, ICrabPotOverlayTile>();

  if (layer === undefined) {
    return [];
  }

  pots.forEach((pot) => {
    getCoveredTiles(pot, getCrabPotOffset(map.water, pot)).forEach((tile) => {
      const key = `${tile.x},${tile.y}`;
      const gid = isOnMap(map, tile.x, tile.y)
        ? layer.gids[tile.y * map.width + tile.x]
        : 0;

      if (
        gid !== 0 &&
        !tiles.has(key) &&
        !isWaterAt(map, { x: tile.x, y: tile.y + 1 })
      ) {
        tiles.set(key, { ...tile, gid });
      }
    });
  });

  return [...tiles.values()];
}

// The game adds the tiles only for a pot of the location's objects
// (CrabPot.placementAction, actionOnPlayerEntry), not for a pot in a holder.
function getShownPots(equipment: IFarmEquipment, date: number) {
  const pots: IInstalledEquipment[] = [];

  forEachFarmItem<IInstalledEquipment>(equipment, (piece) => {
    if (isBobbingPot(piece) && isEquipmentHereToday(piece, date)) {
      pots.push(piece);
    }
  });

  return pots;
}

// A moving tile shows the frame that the map under it shows.
export function getCrabPotOverlayDraws(
  target: ISpriteTarget,
  scene: IFarmScene,
  equipment: IFarmEquipment,
  { date, time }: { date: number; time?: number },
): ISortedDraw[] {
  return getCrabPotOverlayTiles(scene.map, getShownPots(equipment, date)).map(
    ({ gid, x, y }): ISortedDraw => ({
      depth: getCrabPotOverlayDepth(y),
      draw: () => {
        drawTileAt(target, scene, gid, x, y, time);
      },
      layer: "front",
    }),
  );
}

export function getCrabPotOverlayNextChange(
  map: IFarmMap,
  pots: readonly IFarmTile[],
): TNextChange {
  const animations = [
    ...new Set(
      getCrabPotOverlayTiles(map, pots).flatMap(
        ({ gid }) => map.animations.get(gid) ?? [],
      ),
    ),
  ];

  return (time) => getNextFrameChange(animations, time);
}
