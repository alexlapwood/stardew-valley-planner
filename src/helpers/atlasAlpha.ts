import { findAtlas, type TAtlas } from "./atlas";

// The alpha of each pixel of an atlas, row by row.
export interface IAlphaMap {
  alpha: Uint8Array;
  height: number;
  width: number;
}

export type TAlphaReader = (atlas: TAtlas) => IAlphaMap | undefined;

// data has 4 bytes for each pixel, in the order red, green, blue and alpha.
interface IPixels {
  data: ArrayLike<number>;
  height: number;
  width: number;
}

export function toAlphaMap({ data, height, width }: IPixels): IAlphaMap {
  const alpha = new Uint8Array(width * height);

  for (let index = 0; index < alpha.length; index += 1) {
    alpha[index] = data[index * 4 + 3];
  }

  return { alpha, height, width };
}

function readAlphaMap(image: HTMLImageElement) {
  const canvas = document.createElement("canvas");

  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;

  const context = canvas.getContext("2d", { willReadFrequently: true });

  if (context === null) {
    return undefined;
  }

  context.drawImage(image, 0, 0);

  return toAlphaMap(context.getImageData(0, 0, canvas.width, canvas.height));
}

// An atlas is read the first time that an icon needs it, and only then.
export function createAlphaReader(images: HTMLImageElement[]): TAlphaReader {
  const maps = new Map<TAtlas, IAlphaMap | undefined>();

  return (atlas) => {
    if (!maps.has(atlas)) {
      maps.set(atlas, readAlphaMap(findAtlas(images, atlas)));
    }

    return maps.get(atlas);
  };
}
