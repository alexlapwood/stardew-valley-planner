import { drawSprite } from "./atlas";
import { hasPixels } from "./paintedSprites";

export interface ISpriteSource {
  image: CanvasImageSource;
  sprite: TSpriteRect;
}

type TPixelChange = (pixels: Uint8ClampedArray, width: number) => void;

// A drag of the dye sliders makes a new copy at each step. The cap is over the
// 90 prismatic frames (prismaticColour), with room for many dyes.
export const maxCopiesPerSprite = 128;

function makeCopy(
  image: CanvasImageSource,
  sprite: TSpriteRect,
  change: TPixelChange,
) {
  const [, , width, height] = sprite;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d", { willReadFrequently: true });

  if (context === null) {
    return undefined;
  }

  drawSprite(context, image, sprite, 0, 0);

  const pixels = context.getImageData(0, 0, width, height);

  change(pixels.data, width);
  context.putImageData(pixels, 0, 0);

  return canvas;
}

type TCopies = Map<string, HTMLCanvasElement>;

// A read of the pixels of a canvas is slow, so each copy stays.
const copies = new WeakMap<CanvasImageSource, Map<string, TCopies>>();

function getSpriteCopies(image: CanvasImageSource, sprite: TSpriteRect) {
  let bySprite = copies.get(image);

  if (bySprite === undefined) {
    bySprite = new Map();
    copies.set(image, bySprite);
  }

  const spriteKey = sprite.join(",");
  let byChange = bySprite.get(spriteKey);

  if (byChange === undefined) {
    byChange = new Map();
    bySprite.set(spriteKey, byChange);
  }

  return byChange;
}

function findCopy(byChange: TCopies, changeKey: string) {
  const copy = byChange.get(changeKey);

  if (copy !== undefined) {
    byChange.delete(changeKey);
    byChange.set(changeKey, copy);
  }

  return copy;
}

function keepCopy(
  byChange: TCopies,
  changeKey: string,
  copy: HTMLCanvasElement,
) {
  if (byChange.size >= maxCopiesPerSprite) {
    const oldest = byChange.keys().next().value;

    if (oldest !== undefined) {
      byChange.delete(oldest);
    }
  }

  byChange.set(changeKey, copy);
}

export function getSpriteCopy(
  image: CanvasImageSource,
  sprite: TSpriteRect,
  changeKey: string,
  change: TPixelChange,
): ISpriteSource {
  const byChange = getSpriteCopies(image, sprite);
  let copy = findCopy(byChange, changeKey);

  if (copy === undefined && hasPixels(image)) {
    copy = makeCopy(image, sprite, change);

    if (copy !== undefined) {
      keepCopy(byChange, changeKey, copy);
    }
  }

  const [, , width, height] = sprite;

  return copy === undefined
    ? { image, sprite }
    : { image: copy, sprite: [0, 0, width, height] };
}
