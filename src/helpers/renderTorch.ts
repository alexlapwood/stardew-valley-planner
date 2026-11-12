import { drawSprite } from "./atlas";
import { getHeldTorchPieces } from "./heldTorch";

// point is from the top-left pixel of the canvas: the point that a holder
// gives, or the top-left of the tile of a torch on the ground. With no time,
// the flame is still.
export function renderTorchAt(
  context: CanvasRenderingContext2D,
  itemsImage: CanvasImageSource,
  torch: IHeldTorch,
  point: TPixelOffset,
  time = 0,
) {
  const { flame, stick } = getHeldTorchPieces(torch, point, time);
  const [sx, sy, sWidth, sHeight] = flame.sprite;
  const { height, width, x, y } = flame.box;
  const { globalAlpha } = context;

  drawSprite(context, itemsImage, stick.sprite, stick.offset.x, stick.offset.y);
  context.globalAlpha = globalAlpha * torch.flameAlpha;
  context.drawImage(itemsImage, sx, sy, sWidth, sHeight, x, y, width, height);
  context.globalAlpha = globalAlpha;
}
