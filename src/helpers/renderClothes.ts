import { drawSprite, drawSpriteFlipped } from "./atlas";
import {
  getFarmerPieces,
  getPantsPiece,
  getShirtPieces,
} from "./clothesPieces";
import { type IDressedClothes, isShoeKey } from "./mannequinClothes";
import { getMannequinHatPieces } from "./mannequinHat";
import { getPrismaticSource, getTintedSource } from "./prismaticSprites";
import type { ISpriteSource } from "./spriteCopies";

export function drawSource(
  context: CanvasRenderingContext2D,
  { image, sprite }: ISpriteSource,
  { x, y }: IPixelOffset,
  flipped?: true,
) {
  (flipped === true ? drawSpriteFlipped : drawSprite)(
    context,
    image,
    sprite,
    x,
    y,
  );
}

export function renderHat(
  context: CanvasRenderingContext2D,
  image: CanvasImageSource,
  mannequin: IInstalledEquipment,
  hat: IInstalledEquipment,
  time: number | undefined,
) {
  getMannequinHatPieces(hat, mannequin).forEach(({ offset, sprite }) => {
    drawSource(context, getPrismaticSource(image, hat, sprite, time), offset);
  });
}

export function renderPants(
  context: CanvasRenderingContext2D,
  image: CanvasImageSource,
  mannequin: IInstalledEquipment,
  { pants }: IDressedClothes,
) {
  const piece =
    pants === undefined ? undefined : getPantsPiece(mannequin, pants.pants);

  if (pants !== undefined && piece !== undefined) {
    drawSource(
      context,
      getTintedSource(image, piece.sprite, pants.colour),
      piece.offset,
      piece.flipped,
    );
  }
}

export function renderShirt(
  context: CanvasRenderingContext2D,
  image: CanvasImageSource,
  mannequin: IInstalledEquipment,
  { shirt }: IDressedClothes,
) {
  const pieces =
    shirt === undefined ? undefined : getShirtPieces(mannequin, shirt.shirt);

  if (shirt !== undefined && pieces !== undefined) {
    const { mask, plain } = pieces;

    drawSprite(context, image, plain.sprite, plain.offset.x, plain.offset.y);
    drawSource(
      context,
      getTintedSource(image, mask.sprite, shirt.colour),
      mask.offset,
    );
  }
}

// Boots only change the colours of the shoes of the body, so alone they draw
// as the shoe pixels.
export function renderShoes(
  context: CanvasRenderingContext2D,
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
      context,
      image,
      [sx + x, sy + y, 1, 1],
      offset.x + x,
      offset.y + y,
    );
  });
}
