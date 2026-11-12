import {
  getSignDisplay,
  type IDisplayBox,
  type ISignDisplay,
} from "./displayedItems";
import { getPrismaticSource, type ISpriteSource } from "./prismaticSprites";
import { getSignCopy, getSignPlantDisplays, hasFaintBack } from "./signCopies";
import { canSilhouette, getSilhouette } from "./silhouette";

const signBackAlpha = 0.45;

function drawInBox(
  context: CanvasRenderingContext2D,
  { image, sprite: [sx, sy, sWidth, sHeight] }: ISpriteSource,
  { height, width, x, y }: IDisplayBox,
) {
  context.drawImage(image, sx, sy, sWidth, sHeight, x, y, width, height);
}

function getDisplays(
  copy: IInstalledEquipment,
  sign: IFarmTile,
): ISignDisplay[] {
  const plant = getSignPlantDisplays(copy, sign);

  if (plant !== undefined) {
    return plant;
  }

  const display = getSignDisplay(copy, sign);

  return display === undefined ? [] : [display];
}

function getBackImage(
  copy: IInstalledEquipment,
  itemsImage: CanvasImageSource,
) {
  if (hasFaintBack(copy)) {
    return itemsImage;
  }

  return canSilhouette(itemsImage) ? getSilhouette(itemsImage) : undefined;
}

// The game draws the copy behind the item as the item tinted black, which is
// the silhouette of its sprite, or faint for an item that keeps its own
// colours (signCopies). All of the copy goes under all of the item
// (SV › Objects.Sign.draw). time is the time of the map clock.
export function renderOnSign(
  context: CanvasRenderingContext2D,
  itemsImage: CanvasImageSource,
  held: IInstalledEquipment,
  sign: IFarmTile,
  time?: number,
) {
  const copy = getSignCopy(held);
  const displays = getDisplays(copy, sign);
  const backImage = getBackImage(copy, itemsImage);
  const { globalAlpha } = context;

  if (backImage !== undefined) {
    context.globalAlpha = globalAlpha * signBackAlpha;
    displays.forEach(({ back, sprite }) => {
      if (back !== undefined) {
        drawInBox(
          context,
          getPrismaticSource(backImage, copy, sprite, time),
          back,
        );
      }
    });
    context.globalAlpha = globalAlpha;
  }

  displays.forEach(({ front, sprite }) => {
    drawInBox(
      context,
      getPrismaticSource(itemsImage, copy, sprite, time),
      front,
    );
  });
}
