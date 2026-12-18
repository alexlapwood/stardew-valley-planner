import { drawSprite, drawSpriteInBox } from "./atlas";
import { getHeldTorchPieces } from "./heldTorch";
import type { ISpriteTarget } from "./sprites";

// point is from the top-left pixel of the canvas: the point that a holder
// gives, or the top-left of the tile of a torch on the ground. With no time,
// the flame is still.
export function renderTorchAt(
  target: ISpriteTarget,
  itemsImage: CanvasImageSource,
  torch: IHeldTorch,
  point: TPixelOffset,
  time?: number,
) {
  const { stick } = getHeldTorchPieces(torch, point, time ?? 0);

  drawSprite(target, itemsImage, stick.sprite, stick.offset.x, stick.offset.y);
  target.withAlpha(torch.flameAlpha, () => {
    target.moving((frameTime) => {
      const { flame } = getHeldTorchPieces(torch, point, frameTime ?? 0);

      drawSpriteInBox(target, itemsImage, flame.sprite, flame.box);
    }, time);
  });
}
