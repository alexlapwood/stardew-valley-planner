import { drawSprite, drawSpriteFlipped } from "./atlas";
import { getPedestalDisplay } from "./pedestalDisplay";
import { isFlippedOnPedestal } from "./pedestalFlip";
import type { ISpriteTarget } from "./sprites";

export function renderOnPedestal(
  target: ISpriteTarget,
  itemsImage: CanvasImageSource,
  held: IInstalledEquipment,
  pedestal: IInstalledEquipment,
) {
  const display = getPedestalDisplay(held, pedestal);

  if (display === undefined) {
    return;
  }

  const { object, shadow } = display;
  const drawObject = isFlippedOnPedestal(held) ? drawSpriteFlipped : drawSprite;

  if (shadow !== undefined) {
    drawSprite(
      target,
      itemsImage,
      shadow.sprite,
      shadow.offset.x,
      shadow.offset.y,
    );
  }

  drawObject(
    target,
    itemsImage,
    object.sprite,
    object.offset.x,
    object.offset.y,
  );
}
