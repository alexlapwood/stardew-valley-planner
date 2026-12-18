import { water as waterStrip } from "../data/game/water.json";
import { flagsAt, isOnMap } from "./farmMap";
import type { IMapSlot } from "./mapSlots";
import type { ISpriteTarget } from "./sprites";

const tileSize = 16;
const maxByte = 255;

export const waterImageUrl = `images/game/${waterStrip.image}.png`;

export interface IWaterTile {
  bottom: boolean;
  top: boolean;
  x: number;
  y: number;
}

export interface IWaterMotion {
  flip: boolean;
  frame: number;
  slide: number;
}

export interface IWaterDraw {
  dx: number;
  dy: number;
  source: TSpriteRect;
}

function getSlideSteps(strip: IWaterStrip, time: number) {
  return Math.floor((time * strip.slideSpeed) / (strip.slideStep * 1000));
}

function getStepsPerSlide(strip: IWaterStrip) {
  return Math.round(strip.slideLength / strip.slideStep);
}

// The farm canvas shows only whole canvas pixels, so the slide moves only when
// it gets to the next canvas pixel. Then the map does not redraw for a slide
// step that it cannot show.
function getSlideCanvasPixels(
  strip: IWaterStrip,
  stepInSlide: number,
  canvasScale: number,
) {
  return Math.floor(stepInSlide * strip.slideStep * canvasScale);
}

export function getWaterMotion(
  strip: IWaterStrip,
  time: number,
  canvasScale = 1,
): IWaterMotion {
  const steps = getSlideSteps(strip, time);
  const stepsPerSlide = getStepsPerSlide(strip);
  const slidePixels = getSlideCanvasPixels(
    strip,
    steps % stepsPerSlide,
    canvasScale,
  );

  return {
    flip: Math.floor(steps / stepsPerSlide) % 2 === 1,
    frame: Math.floor(time / strip.frameInterval) % strip.frames,
    slide: slidePixels / canvasScale,
  };
}

function getNextVisibleStep(
  strip: IWaterStrip,
  steps: number,
  canvasScale: number,
) {
  const stepsPerSlide = getStepsPerSlide(strip);
  const stepInSlide = steps % stepsPerSlide;
  const slidePixels = getSlideCanvasPixels(strip, stepInSlide, canvasScale);
  let nextStepInSlide = stepInSlide + 1;

  while (
    nextStepInSlide < stepsPerSlide &&
    getSlideCanvasPixels(strip, nextStepInSlide, canvasScale) === slidePixels
  ) {
    nextStepInSlide += 1;
  }

  return steps - stepInSlide + nextStepInSlide;
}

// Floating-point rounding can put the calculated time just before the step,
// and then the clock would wait for a change that does not come.
function getStepTime(strip: IWaterStrip, step: number) {
  const time = Math.ceil((step * strip.slideStep * 1000) / strip.slideSpeed);

  return getSlideSteps(strip, time) < step ? time + 1 : time;
}

export function getWaterNextChange(
  strip: IWaterStrip,
  time: number,
  canvasScale = 1,
) {
  const nextFrame =
    (Math.floor(time / strip.frameInterval) + 1) * strip.frameInterval;
  const nextSlide = getStepTime(
    strip,
    getNextVisibleStep(strip, getSlideSteps(strip, time), canvasScale),
  );

  return Math.min(nextFrame, nextSlide);
}

export function getWaterRow(x: number, y: number, flip: boolean) {
  const odd = (x + y) % 2 === 1;

  return odd === flip ? 0 : 1;
}

export function getWaterTileDraws(
  strip: IWaterStrip,
  { bottom, top, x, y }: IWaterTile,
  { flip, frame, slide }: IWaterMotion,
): IWaterDraw[] {
  const { frameHeight, frameWidth } = strip;
  const sx = frame * frameWidth;
  const sy = getWaterRow(x, y, flip) * frameHeight;
  const dx = x * tileSize;
  const dy = y * tileSize;
  const draws: IWaterDraw[] = [
    top
      ? { dx, dy, source: [sx, sy + slide, frameWidth, frameHeight - slide] }
      : { dx, dy: dy - slide, source: [sx, sy, frameWidth, frameHeight] },
  ];

  if (bottom && slide > 0) {
    const rowBelow = getWaterRow(x, y + 1, flip);

    draws.push({
      dx,
      dy: dy + tileSize - slide,
      source: [sx, rowBelow * frameHeight, frameWidth, slide],
    });
  }

  return draws;
}

function findWaterTiles(map: IFarmMap) {
  const isWater = (x: number, y: number) =>
    isOnMap(map, x, y) && (flagsAt(map, x, y) & map.ruleFlags.water) !== 0;
  const hidden = new Set(
    (map.water.hidden ?? []).map(({ x, y }) => `${x},${y}`),
  );
  const tiles: IWaterTile[] = [];

  for (let y = 0; y < map.height; y += 1) {
    for (let x = 0; x < map.width; x += 1) {
      if (isWater(x, y) && !hidden.has(`${x},${y}`)) {
        tiles.push({
          bottom: !isWater(x, y + 1),
          top: !isWater(x, y - 1),
          x,
          y,
        });
      }
    }
  }

  return tiles;
}

const waterTilesByMap = new WeakMap<IFarmMap, IWaterTile[]>();

export function getWaterTiles(map: IFarmMap) {
  let tiles = waterTilesByMap.get(map);

  if (tiles === undefined) {
    tiles = findWaterTiles(map);
    waterTilesByMap.set(map, tiles);
  }

  return tiles;
}

// The game multiplies each channel of the water by the tint of the season,
// the alpha too.
export function drawWater(
  target: ISpriteTarget,
  image: CanvasImageSource,
  [red, green, blue, alpha]: TRgba,
  { dx, dy, source }: IWaterDraw,
) {
  const [, , width, height] = source;

  target.add({
    alpha: alpha / maxByte,
    colour: [red, green, blue],
    height,
    image,
    source,
    width,
    x: dx,
    y: dy,
  });
}

export function getWaterSlot(
  scene: IFarmScene,
  image: CanvasImageSource,
  canvasScale = 1,
  strip = waterStrip,
): IMapSlot | undefined {
  const tiles = getWaterTiles(scene.map);
  const tint = scene.map.water.tints[scene.season];

  if (tiles.length === 0 || tint === undefined) {
    return undefined;
  }

  // A bottom tile adds its 2nd piece only while the water slides.
  const reserve = tiles.length + tiles.filter(({ bottom }) => bottom).length;

  return {
    draw: (target, time) => {
      target.moving(
        (frameTime) => {
          const motion = getWaterMotion(strip, frameTime ?? 0, canvasScale);

          tiles.forEach((tile) => {
            getWaterTileDraws(strip, tile, motion).forEach((draw) => {
              drawWater(target, image, tint, draw);
            });
          });
        },
        time,
        reserve,
      );
    },
    nextChange: (time) => getWaterNextChange(strip, time, canvasScale),
  };
}
