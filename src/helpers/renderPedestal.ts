import { drawSprite, drawSpriteFlipped } from "./atlas";
import { getPedestalDisplay } from "./pedestalDisplay";
import { isFlippedOnPedestal } from "./pedestalFlip";

export function renderOnPedestal(
  context: CanvasRenderingContext2D,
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
      context,
      itemsImage,
      shadow.sprite,
      shadow.offset.x,
      shadow.offset.y,
    );
  }

  drawObject(
    context,
    itemsImage,
    object.sprite,
    object.offset.x,
    object.offset.y,
  );
}
