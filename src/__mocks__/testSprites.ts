import {
  emptySprite,
  type ISprite,
  type ISpriteList,
  type TSpriteImage,
} from "../helpers/sprites";

export type TDrawCall = [
  image: TSpriteImage,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
];

// The source rect and then the place of each sprite, in the order that the
// older tests check, so they keep their numbers.
export function drawCallsOf(
  sprites: ISpriteList | readonly ISprite[],
): TDrawCall[] {
  const list = "sprites" in sprites ? sprites.sprites : sprites;

  return list
    .filter((sprite) => sprite !== emptySprite)
    .map(({ height, image, source, width, x, y }): TDrawCall => [
      image,
      ...source,
      x,
      y,
      width,
      height,
    ]);
}
