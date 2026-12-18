import { water as waterStrip } from "../data/game/water.json";
import { getCrabPotBob, getPotTop } from "./crabPotBob";
import { getCrabPotOffset } from "./farmWater";
import type { TRgb } from "./prismaticColour";
import { getWaterMotion, getWaterRow, type IWaterDraw } from "./water";

const tileSize = 16;

// SV › Objects.CrabPot.draw draws 56 × (16 + bob) world pixels of the water
// strip, from 48 world pixels down its frame, at 1 world pixel for each
// texel, 4 world pixels right of the pot and 48 down, so the strip reaches to
// the bottom of the pot. The strip goes on into the frame of the tile below
// (water).
const stripLeft = 1;
const stripTop = 12;
const stripWidth = 14;

// SV › Objects.CrabPot.draw fills the strip with this grey times the water
// colour where the map does not draw the water.
const hiddenGrey = 135;
const hiddenAlpha = 215;

export interface ICrabPotLook {
  pot: ISpritePiece;
  strip: IWaterDraw[];
  stripBox: TSpriteRect;
}

export const getUnbobbedTop = (pot: IFarmTile, water: IFarmWater) =>
  pot.y * tileSize + getCrabPotOffset(water, pot)[1];

// The canvas has 1 pixel for each sprite pixel, so the strip goes on whole
// pixels, as the pot does, and ends at the bottom of the pot.
export function getCrabPotLook(
  pot: IFarmTile,
  sprite: TSpriteRect,
  water: IFarmWater,
  time: number,
  strip: IWaterStrip = waterStrip,
): ICrabPotLook {
  const left = pot.x * tileSize + getCrabPotOffset(water, pot)[0];
  const top = getUnbobbedTop(pot, water);
  const potTop = getPotTop(top, getCrabPotBob(pot.x, time));
  const [x, y] = [Math.round(left + stripLeft), Math.round(top + stripTop)];
  const height = potTop + sprite[3] - y;
  const { flip, frame } = getWaterMotion(strip, time);
  const sourceX = frame * strip.frameWidth;
  const firstHeight = Math.min(height, strip.frameHeight - stripTop);
  const firstRow = getWaterRow(pot.x, pot.y, flip) * strip.frameHeight;
  const nextRow = getWaterRow(pot.x, pot.y + 1, flip) * strip.frameHeight;
  const parts: IWaterDraw[] = [
    {
      dx: x,
      dy: y,
      source: [sourceX, firstRow + stripTop, stripWidth, firstHeight],
    },
    {
      dx: x,
      dy: y + firstHeight,
      source: [sourceX, nextRow, stripWidth, height - firstHeight],
    },
  ];

  return {
    pot: { offset: { x: Math.round(left), y: potTop }, sprite },
    strip: parts.filter(({ source }) => source[3] > 0),
    stripBox: [x, y, stripWidth, height],
  };
}

// The game multiplies the colours with their alpha in them, so the colour
// with no alpha in it keeps only the ratio of the grey to its alpha.
export function getHiddenWaterColour([red, green, blue, alpha]: TRgba): {
  alpha: number;
  colour: TRgb;
} {
  const channel = (value: number) =>
    Math.round((hiddenGrey * value) / hiddenAlpha);

  return {
    alpha: (hiddenAlpha * alpha) / 255 / 255,
    colour: [channel(red), channel(green), channel(blue)],
  };
}
