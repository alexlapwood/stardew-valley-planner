type TSilhouetteSource = HTMLCanvasElement | HTMLImageElement;

interface IFill {
  composite: GlobalCompositeOperation;
  style: string;
}

const black: IFill = { composite: "source-in", style: "#000000" };

// The red of highlight-red.png over each pixel of the sprites, so that the
// sprite still shows under it.
const eraseRed: IFill = {
  composite: "source-atop",
  style: "rgba(233, 57, 37, 0.6)",
};

const silhouettes = new WeakMap<TSilhouetteSource, HTMLCanvasElement>();
const redTints = new WeakMap<TSilhouetteSource, HTMLCanvasElement>();

function getSize(image: TSilhouetteSource) {
  return image instanceof HTMLImageElement
    ? { height: image.naturalHeight, width: image.naturalWidth }
    : { height: image.height, width: image.width };
}

function makeFilled(image: TSilhouetteSource, { composite, style }: IFill) {
  const { height, width } = getSize(image);

  // An image that has not loaded has no size, and a blank copy must not stay
  // in the cache.
  if (height === 0 || width === 0) {
    return undefined;
  }

  const canvas = document.createElement("canvas");
  canvas.height = height;
  canvas.width = width;

  const context = canvas.getContext("2d");

  if (context === null) {
    return undefined;
  }

  context.drawImage(image, 0, 0);
  context.globalCompositeOperation = composite;
  context.fillStyle = style;
  context.fillRect(0, 0, width, height);

  return canvas;
}

function getFilled(
  cache: WeakMap<TSilhouetteSource, HTMLCanvasElement>,
  image: TSilhouetteSource,
  fill: IFill,
) {
  const cached = cache.get(image);

  if (cached !== undefined) {
    return cached;
  }

  const filled = makeFilled(image, fill);

  if (filled !== undefined) {
    cache.set(image, filled);
  }

  return filled;
}

export function canSilhouette(
  image: CanvasImageSource,
): image is TSilhouetteSource {
  return (
    image instanceof HTMLImageElement || image instanceof HTMLCanvasElement
  );
}

export function getSilhouette(image: TSilhouetteSource) {
  return getFilled(silhouettes, image, black);
}

export function getRedTint(image: TSilhouetteSource) {
  return getFilled(redTints, image, eraseRed);
}
