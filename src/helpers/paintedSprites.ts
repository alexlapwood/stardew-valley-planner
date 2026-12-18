import type { ISpriteTarget, TRecolour } from "./sprites";

type TRgb = [red: number, green: number, blue: number];

// color goes on the sprite pixels where the mask is exactly maskColor.
export interface IMaskPaint {
  color: IPaintColor;
  maskColor: TRgb;
}

// offset is the offset of the sprite that the mask paints.
export interface IPaintJob {
  mask: ISpritePiece;
  offset: IPixelOffset;
  regions: readonly IMaskPaint[];
}

const maxByte = 255;
const paintChannels = [0, 1, 2] as const;

function hueToChannel(q1: number, q2: number, hue: number) {
  const h = hue > 360 ? hue - 360 : hue < 0 ? hue + 360 : hue;

  if (h < 60) {
    return q1 + ((q2 - q1) * h) / 60;
  }

  if (h < 180) {
    return q2;
  }

  if (h < 240) {
    return q1 + ((q2 - q1) * (240 - h)) / 60;
  }

  return q1;
}

const toByte = (channel: number) => Math.trunc(channel * 255);

// SV › Utility.HSLtoRGB, which rounds down.
export function hslToRgb(
  hue: number,
  saturation: number,
  lightness: number,
): TRgb {
  const q2 =
    lightness <= 0.5
      ? lightness * (1 + saturation)
      : lightness + saturation - lightness * saturation;
  const q1 = 2 * lightness - q2;

  if (saturation === 0) {
    const grey = toByte(lightness);

    return [grey, grey, grey];
  }

  return [
    toByte(hueToChannel(q1, q2, hue + 120)),
    toByte(hueToChannel(q1, q2, hue)),
    toByte(hueToChannel(q1, q2, hue - 120)),
  ];
}

// Each mask colour of the game's paint data is pure red, green or blue, so the
// shader finds the region of a mask pixel from its 1 full channel.
const isOnlyChannel = (maskColor: TRgb, channel: number) =>
  maskColor.every((value, index) =>
    index === channel ? value === maxByte : value === 0,
  );

// The mask lines up with the frame where the two offsets put it.
function toPaintRecolour(
  image: CanvasImageSource,
  { mask, offset, regions }: IPaintJob,
): TRecolour {
  const [maskX, maskY] = mask.sprite;

  return {
    mask: {
      image,
      x: maskX + offset.x - mask.offset.x,
      y: maskY + offset.y - mask.offset.y,
    },
    mode: "paint",
    paints: paintChannels.map(
      (channel) =>
        regions.find(({ maskColor }) => isOnlyChannel(maskColor, channel))
          ?.color,
    ),
  };
}

// The mask is in the same image as the sprite. With no job, the sprite draws
// as it is.
export function drawPaintedSprite(
  target: ISpriteTarget,
  image: CanvasImageSource,
  frame: TSpriteRect,
  dx: number,
  dy: number,
  job?: IPaintJob,
) {
  const [, , width, height] = frame;

  target.add({
    ...(job === undefined ? {} : { recolour: toPaintRecolour(image, job) }),
    height,
    image,
    source: frame,
    width,
    x: dx,
    y: dy,
  });
}
