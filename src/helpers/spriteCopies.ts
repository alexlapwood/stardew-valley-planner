import { drawSprite } from "./atlas";
import { hasPixels } from "./paintedSprites";

export interface ISpriteSource {
  image: CanvasImageSource;
  sprite: TSpriteRect;
}

type TPixelChange = (pixels: Uint8ClampedArray, width: number) => void;

interface ICopy {
  canvas: HTMLCanvasElement;
  usedAt: number;
}

type TCopies = Map<string, ICopy>;

// A read of the pixels of a canvas is slow, so a copy stays while the screen
// uses it. A drag of the dye sliders makes a new copy at each step, so past the
// cap a sprite lets go of the copies that it has not used for a while. The cap
// is over the 90 prismatic frames (prismaticColour), because each frame comes
// back only once in a 9 s loop.
export const maxCopiesPerSprite = 128;
export const copyKeepMs = 1000;

const copies = new WeakMap<CanvasImageSource, Map<string, TCopies>>();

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

function findCopy(byChange: TCopies, changeKey: string, now: number) {
  const copy = byChange.get(changeKey);

  if (copy !== undefined) {
    copy.usedAt = now;
    byChange.delete(changeKey);
    byChange.set(changeKey, copy);
  }

  return copy?.canvas;
}

function dropUnusedCopies(byChange: TCopies, now: number) {
  for (const [changeKey, { usedAt }] of byChange) {
    if (byChange.size <= maxCopiesPerSprite || now - usedAt < copyKeepMs) {
      return;
    }

    byChange.delete(changeKey);
  }
}

export function getSpriteCopy(
  image: CanvasImageSource,
  sprite: TSpriteRect,
  changeKey: string,
  change: TPixelChange,
): ISpriteSource {
  const byChange = getSpriteCopies(image, sprite);
  const now = performance.now();
  let canvas = findCopy(byChange, changeKey, now);

  if (canvas === undefined && hasPixels(image)) {
    canvas = makeCopy(image, sprite, change);

    if (canvas !== undefined) {
      byChange.set(changeKey, { canvas, usedAt: now });
      dropUnusedCopies(byChange, now);
    }
  }

  const [, , width, height] = sprite;

  return canvas === undefined
    ? { image, sprite }
    : { image: canvas, sprite: [0, 0, width, height] };
}
