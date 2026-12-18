import {
  drawSolid,
  drawSprite,
  drawSpriteInBox,
  drawSpriteOnTile,
} from "./atlas";
import { isBobbingPot } from "./crabPotClock";
import { getCrabPotLook, getHiddenWaterColour } from "./crabPotLook";
import {
  getCrabPotSplash,
  getSplashLook,
  type ISplashLook,
} from "./crabPotSplash";
import { forEachFarmItem, isEquipmentHereToday } from "./farm";
import type { IWaterLook } from "./renderFishPond";
import type { ISpriteTarget } from "./sprites";
import { drawWater } from "./water";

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

function drawPotInWater(
  target: ISpriteTarget,
  itemsImage: CanvasImageSource,
  pot: IFarmTile,
  sprite: TSpriteRect,
  water: IPotWater,
  time: number,
) {
  const look = getCrabPotLook(pot, sprite, water.farm, time);
  const { image, tint } = water;

  drawSprite(target, itemsImage, sprite, look.pot.offset.x, look.pot.offset.y);

  if (tint === undefined) {
    return;
  }

  if (isHidden(water.farm, pot)) {
    const [x, y, width, height] = look.stripBox;
    const { alpha, colour } = getHiddenWaterColour(tint);

    target.withAlpha(alpha, () => {
      drawSolid(target, colour, { height, width, x, y });
    });
    return;
  }

  look.strip.forEach((draw) => {
    drawWater(target, image, tint, draw);
  });
}

// The pot and the strip of water, which is in 1 or 2 pieces as the pot bobs.
const potInWaterSprites = 3;

// The game draws the strip of water over the bottom of the pot
// (SV › Objects.CrabPot.draw). With no farm water, the pot is still on its
// tile.
export function renderCrabPotToContext(
  target: ISpriteTarget,
  itemsImage: CanvasImageSource,
  pot: IFarmTile,
  sprite: TSpriteRect,
  { time, water }: { time?: number; water?: IPotWater },
) {
  if (water === undefined) {
    drawSpriteOnTile(target, itemsImage, sprite, pot.x, pot.y);
    return;
  }

  target.moving(
    (frameTime) => {
      drawPotInWater(target, itemsImage, pot, sprite, water, frameTime ?? 0);
    },
    time,
    potInWaterSprites,
  );
}

function drawSplash(
  target: ISpriteTarget,
  itemsImage: CanvasImageSource,
  { alpha, box, flipped, sprite }: ISplashLook,
) {
  target.withAlpha(alpha, () => {
    drawSpriteInBox(target, itemsImage, sprite, box, flipped);
  });
}

// The game draws a splash under all the sprites, also its own pot and the
// strip, and over the map and the ground (SV › Objects.CrabPot.draw: layer
// depth 0.001). With no time, the map does not animate, so no splash shows.
export function renderCrabPotSplashes(
  target: ISpriteTarget,
  itemsImage: CanvasImageSource,
  equipment: IFarmEquipment,
  { date, time, water }: { date: number; time?: number; water: IPotWater },
) {
  if (time === undefined) {
    return;
  }

  const pots: { piece: IInstalledEquipment; splash: IItemSplash }[] = [];

  forEachFarmItem<IInstalledEquipment>(equipment, (piece) => {
    const splash = getCrabPotSplash(piece);

    if (
      splash !== undefined &&
      isBobbingPot(piece) &&
      isEquipmentHereToday(piece, date)
    ) {
      pots.push({ piece, splash });
    }
  });

  if (pots.length === 0) {
    return;
  }

  target.moving(
    (frameTime) => {
      pots.forEach(({ piece, splash }) => {
        const look = getSplashLook(splash, piece, water.farm, frameTime ?? 0);

        if (look !== undefined) {
          drawSplash(target, itemsImage, look);
        }
      });
    },
    time,
    pots.length,
  );
}
