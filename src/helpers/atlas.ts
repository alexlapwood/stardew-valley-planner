import type { TRgb } from "./prismaticColour";
import { type ISpriteTarget, solidPixel } from "./sprites";
import type { IPixelRect } from "./tallSprites";

export const atlasUrls = {
  buildings: "images/game/buildings.png",
  bushes: "images/game/bushes.png",
  crops: "images/game/crops.png",
  fences: "images/game/fences.png",
  flooring: "images/game/flooring.png",
  flooringWinter: "images/game/flooring_winter.png",
  giantCrops: "images/game/giantCrops.png",
  grass: "images/game/grass.png",
  items: "images/game/items.png",
  materials: "images/game/materials.png",
  robin: "images/game/robin.png",
  trees: "images/game/trees.png",
} as const;

export type TAtlas = keyof typeof atlasUrls;

export function atlasSprite(atlas: TAtlas, rect: TSpriteRect) {
  const [x, y, width, height] = rect;

  return { height, src: atlasUrls[atlas], width, x, y };
}

export function findImage(images: HTMLImageElement[], path: string) {
  const image = images.find((candidate) => candidate.src.includes(path));

  if (image === undefined) {
    throw new Error("Error loading images");
  }

  return image;
}

export function findAtlas(images: HTMLImageElement[], atlas: TAtlas) {
  return findImage(images, atlasUrls[atlas]);
}

const tinted = (colour: TRgb | undefined) =>
  colour === undefined ? {} : { colour };

// colour multiplies the pixels of the sprite, as the game's tint does.
export function drawSprite(
  target: ISpriteTarget,
  image: CanvasImageSource,
  rect: TSpriteRect,
  dx: number,
  dy: number,
  colour?: TRgb,
) {
  const [, , width, height] = rect;

  target.add({
    ...tinted(colour),
    height,
    image,
    source: rect,
    width,
    x: dx,
    y: dy,
  });
}

export function drawSpriteFlipped(
  target: ISpriteTarget,
  image: CanvasImageSource,
  rect: TSpriteRect,
  dx: number,
  dy: number,
  colour?: TRgb,
) {
  const [, , width, height] = rect;

  target.add({
    ...tinted(colour),
    flipX: true,
    height,
    image,
    source: rect,
    width,
    x: dx,
    y: dy,
  });
}

export function drawSpriteInBox(
  target: ISpriteTarget,
  image: CanvasImageSource,
  rect: TSpriteRect,
  { height, width, x, y }: IPixelRect,
  flipped = false,
  colour?: TRgb,
) {
  target.add({
    ...tinted(colour),
    ...(flipped ? { flipX: true } : {}),
    height,
    image,
    source: rect,
    width,
    x,
    y,
  });
}

export function drawSolid(
  target: ISpriteTarget,
  colour: TRgb,
  { height, width, x, y }: IPixelRect,
) {
  target.add({
    colour,
    height,
    image: solidPixel,
    source: [0, 0, 1, 1],
    width,
    x,
    y,
  });
}

export function drawSpriteOnTile(
  target: ISpriteTarget,
  image: CanvasImageSource,
  rect: TSpriteRect,
  x: number,
  y: number,
) {
  const [, , width, height] = rect;

  drawSprite(
    target,
    image,
    rect,
    x * 16 + (16 - width) / 2,
    y * 16 + 16 - height,
  );
}
