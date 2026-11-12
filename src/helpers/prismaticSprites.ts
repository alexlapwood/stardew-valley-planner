import { drawSprite } from "./atlas";
import { hasPixels } from "./paintedSprites";
import {
  getFrameColour,
  getPrismaticFrame,
  type TRgb,
} from "./prismaticColour";
import { isPrismatic } from "./prismaticHats";

type TSkinnedThing = Pick<IInstalledEquipment, "equipmentId" | "skin">;

export interface ISpriteSource {
  image: CanvasImageSource;
  sprite: TSpriteRect;
}

const maxByte = 255;

// SpriteBatch multiplies each channel of the sprite by the colour. Each
// prismatic colour is opaque, so the alpha stays, and a pixel with straight
// alpha gets the same colour as the premultiplied pixel of the game.
export function tintPixels(
  pixels: Uint8ClampedArray,
  [red, green, blue]: TRgb,
) {
  for (let index = 0; index + 3 < pixels.length; index += 4) {
    pixels[index] = Math.round((pixels[index] * red) / maxByte);
    pixels[index + 1] = Math.round((pixels[index + 1] * green) / maxByte);
    pixels[index + 2] = Math.round((pixels[index + 2] * blue) / maxByte);
  }
}

function makeTintedSprite(
  image: CanvasImageSource,
  sprite: TSpriteRect,
  colour: TRgb,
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

  tintPixels(pixels.data, colour);
  context.putImageData(pixels, 0, 0);

  return canvas;
}

// A tint reads the pixels back from a canvas, which is slow, so each tinted
// copy stays for the next loops of the colours.
const tintedSprites = new WeakMap<
  CanvasImageSource,
  Map<string, HTMLCanvasElement>
>();

function getTintedSprite(
  image: CanvasImageSource,
  sprite: TSpriteRect,
  frame: number,
) {
  let byKey = tintedSprites.get(image);

  if (byKey === undefined) {
    byKey = new Map();
    tintedSprites.set(image, byKey);
  }

  const key = `${sprite.join(",")}@${frame}`;
  const cached = byKey.get(key);

  if (cached !== undefined || !hasPixels(image)) {
    return cached;
  }

  const tinted = makeTintedSprite(image, sprite, getFrameColour(frame));

  if (tinted !== undefined) {
    byKey.set(key, tinted);
  }

  return tinted;
}

// SV › Objects.Hat.drawInMenu, Hat.draw, FarmerRenderer.drawHairAndAccesories
// and Object.draw for Rarecrow #126 draw a Prismatic hat in the colour of the
// time, not in the colour that they are given. time is the time of the map
// clock, and with no time, the colour is the first one.
export function getPrismaticSource(
  image: CanvasImageSource,
  thing: TSkinnedThing,
  sprite: TSpriteRect,
  time = 0,
): ISpriteSource {
  const tinted = isPrismatic(thing)
    ? getTintedSprite(image, sprite, getPrismaticFrame(time))
    : undefined;
  const [, , width, height] = sprite;

  return tinted === undefined
    ? { image, sprite }
    : { image: tinted, sprite: [0, 0, width, height] };
}
