import { water as waterStrip } from "../data/game/water.json";
import { drawSprite, drawSpriteOnTile } from "./atlas";
import { isBobbingPot } from "./crabPotClock";
import { getCrabPotLook, getHiddenWaterColour } from "./crabPotLook";
import {
  getCrabPotSplash,
  getSplashLook,
  type ISplashLook,
} from "./crabPotSplash";
import { forEachFarmItem, isEquipmentHereToday } from "./farm";
import type { IWaterLook } from "./renderFishPond";
import { getTintedStrip } from "./water";

// The water that a crab pot floats in: the look of the farm water in the
// season, and the water of the farm map, which has the shore and the tiles
// where the map draws no water.
export interface IPotWater extends IWaterLook {
  farm: IFarmWater;
}

export const getPotWater = (
  { map, season }: IFarmScene,
  image: CanvasImageSource,
): IPotWater => ({ farm: map.water, image, tint: map.water.tints[season] });

const isHidden = ({ hidden = [] }: IFarmWater, { x, y }: IFarmTile) =>
  hidden.some((tile) => tile.x === x && tile.y === y);

// The game draws the strip of water over the bottom of the pot
// (SV › Objects.CrabPot.draw). With no farm water, the pot is still on its
// tile.
export function renderCrabPotToContext(
  context: CanvasRenderingContext2D,
  itemsImage: CanvasImageSource,
  pot: IFarmTile,
  sprite: TSpriteRect,
  { time = 0, water }: { time?: number; water?: IPotWater },
) {
  if (water === undefined) {
    drawSpriteOnTile(context, itemsImage, sprite, pot.x, pot.y);
    return;
  }

  const look = getCrabPotLook(pot, sprite, water.farm, time);

  drawSprite(context, itemsImage, sprite, look.pot.offset.x, look.pot.offset.y);

  if (water.tint === undefined) {
    return;
  }

  if (isHidden(water.farm, pot)) {
    const [x, y, width, height] = look.stripBox;

    context.fillStyle = getHiddenWaterColour(water.tint);
    context.fillRect(x, y, width, height);
    return;
  }

  const tinted = getTintedStrip(waterStrip, water.image, water.tint);

  look.strip.forEach(({ dx, dy, source }) => {
    drawSprite(context, tinted, source, dx, dy);
  });
}

function drawSplash(
  context: CanvasRenderingContext2D,
  itemsImage: CanvasImageSource,
  { alpha, box, flipped, sprite }: ISplashLook,
) {
  const [sx, sy, sWidth, sHeight] = sprite;
  const { height, width, x, y } = box;

  context.save();
  context.globalAlpha *= alpha;
  context.translate(flipped ? x + width : x, y);
  context.scale(flipped ? -1 : 1, 1);
  context.drawImage(itemsImage, sx, sy, sWidth, sHeight, 0, 0, width, height);
  context.restore();
}

// The game draws a splash under all the sprites, also its own pot and the
// strip, and over the map and the ground (SV › Objects.CrabPot.draw: layer
// depth 0.001). With no time, the map does not animate, so no splash shows.
export function renderCrabPotSplashes(
  context: CanvasRenderingContext2D,
  itemsImage: CanvasImageSource,
  equipment: IFarmEquipment,
  { date, time, water }: { date: number; time?: number; water: IPotWater },
) {
  if (time === undefined) {
    return;
  }

  forEachFarmItem<IInstalledEquipment>(equipment, (piece) => {
    const splash = getCrabPotSplash(piece);

    if (
      splash === undefined ||
      !isBobbingPot(piece) ||
      !isEquipmentHereToday(piece, date)
    ) {
      return;
    }

    const look = getSplashLook(splash, piece, water.farm, time);

    if (look !== undefined) {
      drawSplash(context, itemsImage, look);
    }
  });
}
