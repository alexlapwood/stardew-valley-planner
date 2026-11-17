import {
  getFrameColour,
  getPrismaticFrame,
  type TRgb,
} from "./prismaticColour";
import { isPrismatic } from "./prismaticHats";
import { getSpriteCopy, type ISpriteSource } from "./spriteCopies";

type TSkinnedThing = Pick<IInstalledEquipment, "equipmentId" | "skin">;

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

export function getTintedSource(
  image: CanvasImageSource,
  sprite: TSpriteRect,
  colour: TRgb,
): ISpriteSource {
  return getSpriteCopy(image, sprite, `tint ${colour.join(",")}`, (pixels) => {
    tintPixels(pixels, colour);
  });
}

export const getPrismaticTint = (time = 0) =>
  getFrameColour(getPrismaticFrame(time));

// SV › Objects.Hat.drawInMenu, Hat.draw, FarmerRenderer.drawHairAndAccesories
// and Object.draw for Rarecrow #126 draw a Prismatic hat in the colour of the
// time, not in the colour that they are given. time is the time of the map
// clock.
export function getPrismaticSource(
  image: CanvasImageSource,
  thing: TSkinnedThing,
  sprite: TSpriteRect,
  time?: number,
): ISpriteSource {
  return isPrismatic(thing)
    ? getTintedSource(image, sprite, getPrismaticTint(time))
    : { image, sprite };
}
