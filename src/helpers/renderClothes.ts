import { drawSprite, drawSpriteFlipped } from "./atlas";
import {
  getFarmerPieces,
  getPantsPiece,
  getShirtPieces,
} from "./clothesPieces";
import { type IDressedClothes, isShoeKey } from "./mannequinClothes";
import { getMannequinHatPieces } from "./mannequinHat";
import { getPrismaticTintOf, isPrismatic } from "./prismaticHats";
import type { ISpriteTarget } from "./sprites";

export function renderHat(
  target: ISpriteTarget,
  image: CanvasImageSource,
  mannequin: IInstalledEquipment,
  hat: IInstalledEquipment,
  time: number | undefined,
) {
  const drawHat = (frameTime: number | undefined) => {
    const colour = getPrismaticTintOf(hat, frameTime);

    getMannequinHatPieces(hat, mannequin).forEach(({ offset, sprite }) => {
      drawSprite(target, image, sprite, offset.x, offset.y, colour);
    });
  };

  if (isPrismatic(hat)) {
    target.moving(drawHat, time);
  } else {
    drawHat(time);
  }
}

export function renderPants(
  target: ISpriteTarget,
  image: CanvasImageSource,
  mannequin: IInstalledEquipment,
  { pants }: IDressedClothes,
) {
  const piece =
    pants === undefined ? undefined : getPantsPiece(mannequin, pants.pants);

  if (pants !== undefined && piece !== undefined) {
    const { flipped, offset, sprite } = piece;

    (flipped === true ? drawSpriteFlipped : drawSprite)(
      target,
      image,
      sprite,
      offset.x,
      offset.y,
      pants.colour,
    );
  }
}

export function renderShirt(
  target: ISpriteTarget,
  image: CanvasImageSource,
  mannequin: IInstalledEquipment,
  { shirt }: IDressedClothes,
) {
  const pieces =
    shirt === undefined ? undefined : getShirtPieces(mannequin, shirt.shirt);

  if (shirt !== undefined && pieces !== undefined) {
    const { mask, plain } = pieces;

    drawSprite(target, image, plain.sprite, plain.offset.x, plain.offset.y);
    drawSprite(
      target,
      image,
      mask.sprite,
      mask.offset.x,
      mask.offset.y,
      shirt.colour,
    );
  }
}

// Boots only change the colours of the shoes of the body, so alone they draw
// as the shoe pixels.
export function renderShoes(
  target: ISpriteTarget,
  image: CanvasImageSource,
  mannequin: IInstalledEquipment,
) {
  const body = getFarmerPieces(mannequin)?.body;

  if (body === undefined) {
    return;
  }

  const {
    offset,
    sprite: [sx, sy],
  } = body;

  body.keys.filter(isShoeKey).forEach(([x, y]) => {
    drawSprite(
      target,
      image,
      [sx + x, sy + y, 1, 1],
      offset.x + x,
      offset.y + y,
    );
  });
}
