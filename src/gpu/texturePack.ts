import { solidPixel, type TSpriteImage } from "../helpers/sprites";

const packWidth = 2048;

// The largest texture side that a WebGPU device in compatibility mode must
// give. A core device gives 8192, but the farm asks for no extra limits.
const maxTextureSide = 4096;

export interface IPackedImage {
  height: number;
  image: TSpriteImage;
  width: number;
  x: number;
  y: number;
}

// The white texel of the solid fills is in places as solidPixel.
export interface ITexturePack {
  height: number;
  places: ReadonlyMap<TSpriteImage, IPackedImage>;
  width: number;
}

interface ISize {
  height: number;
  width: number;
}

interface IStep {
  width: number;
  x: number;
  y: number;
}

interface ISpot {
  index: number;
  y: number;
}

const whiteTexel: ISize = { height: 1, width: 1 };

function sizeOf(image: CanvasImageSource): ISize {
  if (image instanceof HTMLImageElement) {
    return { height: image.naturalHeight, width: image.naturalWidth };
  }

  if (
    "width" in image &&
    typeof image.width === "number" &&
    typeof image.height === "number"
  ) {
    return { height: image.height, width: image.width };
  }

  throw new Error("The texture pack cannot read the size of this image.");
}

function checkSide(side: number) {
  if (side > maxTextureSide) {
    throw new Error(
      `The images need a texture side of ${side} px, but a WebGPU device in compatibility mode can give only ${maxTextureSide} px.`,
    );
  }
}

function findSpot(
  skyline: readonly IStep[],
  width: number,
  textureWidth: number,
): ISpot {
  let best: ISpot | undefined;

  for (let index = 0; index < skyline.length; index += 1) {
    const left = skyline[index].x;

    if (left + width > textureWidth) {
      break;
    }

    let y = 0;

    for (
      let at = index;
      at < skyline.length && skyline[at].x < left + width;
      at += 1
    ) {
      y = Math.max(y, skyline[at].y);
    }

    if (best === undefined || y < best.y) {
      best = { index, y };
    }
  }

  if (best === undefined) {
    throw new Error(`An image of ${width} px is wider than its texture.`);
  }

  return best;
}

function raise(skyline: readonly IStep[], top: IStep): IStep[] {
  const right = top.x + top.width;
  const steps: IStep[] = [];

  for (const step of skyline) {
    const end = step.x + step.width;

    if (end <= top.x || step.x >= right) {
      steps.push(step);
    } else {
      if (step.x < top.x) {
        steps.push({ width: top.x - step.x, x: step.x, y: step.y });
      }

      if (end > right) {
        steps.push({ width: end - right, x: right, y: step.y });
      }
    }
  }

  steps.push(top);
  steps.sort((a, b) => a.x - b.x);

  return steps.reduce<IStep[]>((merged, step) => {
    const last = merged.at(-1);

    if (last?.y === step.y) {
      last.width += step.width;
    } else {
      merged.push({ ...step });
    }

    return merged;
  }, []);
}

function packImages(
  images: readonly (readonly [TSpriteImage, ISize])[],
): ITexturePack {
  const unique = [...new Map(images).entries()];
  const width = Math.max(packWidth, ...unique.map(([, size]) => size.width));

  checkSide(width);

  const sorted = unique.toSorted(
    ([, a], [, b]) => b.height - a.height || b.width - a.width,
  );
  const placed = new Map<TSpriteImage, IPackedImage>();
  let skyline: IStep[] = [{ width, x: 0, y: 0 }];
  let height = 1;

  for (const [image, size] of sorted) {
    if (size.width < 1 || size.height < 1) {
      throw new Error(
        "An image has no pixels, so it cannot go in a texture. Did it load?",
      );
    }

    const spot = findSpot(skyline, size.width, width);
    const x = skyline[spot.index].x;

    placed.set(image, { ...size, image, x, y: spot.y });
    skyline = raise(skyline, { width: size.width, x, y: spot.y + size.height });
    height = Math.max(height, spot.y + size.height);
  }

  checkSide(height);

  return { height, places: placed, width };
}

const withSizes = (images: readonly CanvasImageSource[]) =>
  images.map((image) => [image, sizeOf(image)] as const);

// The plan images and the white texel, so that a solid fill needs no texture
// of its own.
export const packAtlasTexture = (images: readonly CanvasImageSource[]) =>
  packImages([...withSizes(images), [solidPixel, whiteTexel]]);

export const packMapTexture = (sheets: readonly CanvasImageSource[]) =>
  packImages(withSizes(sheets));
